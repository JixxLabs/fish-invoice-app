from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
import os
from collections import defaultdict
from threading import Lock
from time import monotonic
from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.responses import JSONResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session, joinedload
from .database import Base, engine, get_db
from .models import ShopSettings, Fish, Invoice, InvoiceItem
from .schemas import ShopSettingsIn, ShopSettingsOut, FishIn, FishOut, InvoiceIn, InvoiceOut

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Fish Invoice API", version="1.0.0")

def clean_fish_name(name: str) -> str:
    import re
    return re.sub(r"\s*[—–-]\s*₹?\s*[\d,]+(?:\.\d+)?\s*/\s*kg.*$", "", name, flags=re.IGNORECASE).strip()

origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]
trusted_hosts = [x.strip() for x in os.getenv("TRUSTED_HOSTS", "localhost,127.0.0.1").split(",") if x.strip()]
app.add_middleware(TrustedHostMiddleware, allowed_hosts=trusted_hosts)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.url.scheme == "https":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response

class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, limit: int = 120, window_seconds: int = 60):
        super().__init__(app)
        self.limit = limit
        self.window_seconds = window_seconds
        self.requests = defaultdict(list)
        self.lock = Lock()

    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS":
            return await call_next(request)
        client_ip = request.client.host if request.client else "unknown"
        now = monotonic()
        with self.lock:
            recent = [timestamp for timestamp in self.requests[client_ip] if now - timestamp < self.window_seconds]
            if len(recent) >= self.limit:
                retry_after = max(1, int(self.window_seconds - (now - recent[0])))
                return JSONResponse(
                    {"detail": "Too many requests. Try again later."},
                    status_code=429,
                    headers={"Retry-After": str(retry_after)},
                )
            recent.append(now)
            self.requests[client_ip] = recent
        return await call_next(request)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

TWOPLACES = Decimal("0.01")
THREEPLACES = Decimal("0.001")

def money(v: Decimal) -> Decimal:
    return Decimal(v).quantize(TWOPLACES, rounding=ROUND_HALF_UP)

def next_invoice_number(db: Session) -> str:
    year = datetime.utcnow().year
    prefix = f"INV-{year}-"
    latest = db.query(Invoice).filter(Invoice.invoice_number.like(prefix + "%")).order_by(desc(Invoice.id)).first()
    if not latest:
        return f"{prefix}0001"
    try:
        n = int(latest.invoice_number.split("-")[-1]) + 1
    except ValueError:
        n = latest.id + 1
    return f"{prefix}{n:04d}"

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/settings", response_model=ShopSettingsOut)
def get_settings(db: Session = Depends(get_db)):
    settings = db.query(ShopSettings).first()
    if not settings:
        settings = ShopSettings(shop_name="Fish Market", header_text="Fresh Quality Fish", footer_text="Thank you for your business!")
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings

@app.put("/api/settings", response_model=ShopSettingsOut)
def update_settings(data: ShopSettingsIn, db: Session = Depends(get_db)):
    settings = db.query(ShopSettings).first()
    if not settings:
        settings = ShopSettings()
        db.add(settings)
    for key, value in data.model_dump().items():
        setattr(settings, key, value)
    db.commit()
    db.refresh(settings)
    return settings

@app.get("/api/fish", response_model=list[FishOut])
def list_fish(db: Session = Depends(get_db)):
    fish = db.query(Fish).filter(Fish.active == 1).order_by(Fish.name.asc()).all()
    return [{**item.__dict__, "name": clean_fish_name(item.name)} for item in fish]

@app.post("/api/fish", response_model=FishOut)
def create_fish(data: FishIn, db: Session = Depends(get_db)):
    fish_name = clean_fish_name(data.name)
    if db.query(Fish).filter(Fish.name == fish_name).first():
        raise HTTPException(409, "Fish with this name already exists")
    fish = Fish(name=fish_name, price_per_kg=data.price_per_kg)
    db.add(fish)
    db.commit()
    db.refresh(fish)
    return fish

@app.put("/api/fish/{fish_id}", response_model=FishOut)
def update_fish(fish_id: int, data: FishIn, db: Session = Depends(get_db)):
    fish = db.get(Fish, fish_id)
    if not fish:
        raise HTTPException(404, "Fish not found")
    fish_name = clean_fish_name(data.name)
    duplicate = db.query(Fish).filter(Fish.name == fish_name, Fish.id != fish_id).first()
    if duplicate:
        raise HTTPException(409, "Fish with this name already exists")
    fish.name = fish_name
    fish.price_per_kg = data.price_per_kg
    db.commit()
    db.refresh(fish)
    return fish

@app.delete("/api/fish/{fish_id}")
def delete_fish(fish_id: int, db: Session = Depends(get_db)):
    fish = db.get(Fish, fish_id)
    if not fish:
        raise HTTPException(404, "Fish not found")
    fish.active = 0
    db.commit()
    return {"message": "Fish deleted"}

@app.post("/api/invoices", response_model=InvoiceOut)
def create_invoice(data: InvoiceIn, db: Session = Depends(get_db)):
    if not data.items:
        raise HTTPException(400, "At least one item is required")
    subtotal = Decimal("0")
    prepared = []
    for item in data.items:
        if item.weight_unit not in ("kg", "g", "ton"):
            raise HTTPException(400, "weight_unit must be kg, g, or ton")
        weight_kg = {
            "kg": item.weight,
            "g": item.weight / Decimal("1000"),
            "ton": item.weight * Decimal("1000"),
        }[item.weight_unit]
        line_total = money(weight_kg * item.price_per_kg)
        subtotal += line_total
        prepared.append((item, weight_kg, line_total))
    subtotal = money(subtotal)
    discount = money(min(data.discount, subtotal))
    total = money(subtotal - discount)
    invoice = Invoice(
        invoice_number=next_invoice_number(db),
        customer_name=(data.customer_name or "").strip() or None,
        subtotal=subtotal,
        discount=discount,
        total=total,
        note=data.note,
    )
    db.add(invoice)
    db.flush()
    for item, weight_kg, line_total in prepared:
        db.add(InvoiceItem(
            invoice_id=invoice.id,
            fish_id=item.fish_id,
            fish_name=item.fish_name,
            weight=item.weight,
            weight_unit=item.weight_unit,
            weight_kg=weight_kg.quantize(THREEPLACES),
            price_per_kg=item.price_per_kg,
            total=line_total,
        ))
    db.commit()
    return get_invoice(invoice.id, db)

@app.get("/api/invoices", response_model=list[InvoiceOut])
def list_invoices(db: Session = Depends(get_db)):
    return db.query(Invoice).options(joinedload(Invoice.items)).order_by(desc(Invoice.invoice_date)).limit(200).all()

@app.get("/api/invoices/{invoice_id}", response_model=InvoiceOut)
def get_invoice(invoice_id: int, db: Session = Depends(get_db)):
    invoice = db.query(Invoice).options(joinedload(Invoice.items)).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(404, "Invoice not found")
    return invoice

@app.delete("/api/invoices/{invoice_id}")
def delete_invoice(invoice_id: int, db: Session = Depends(get_db)):
    invoice = db.get(Invoice, invoice_id)
    if not invoice:
        raise HTTPException(404, "Invoice not found")
    db.delete(invoice)
    db.commit()
    return {"message": "Invoice deleted"}
