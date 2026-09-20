from datetime import datetime
from decimal import Decimal
from sqlalchemy import Column, Integer, String, Numeric, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from .database import Base

class ShopSettings(Base):
    __tablename__ = "shop_settings"
    id = Column(Integer, primary_key=True, index=True)
    shop_name = Column(String(200), nullable=False, default="Fish Market")
    logo_url = Column(Text, nullable=True)
    address = Column(Text, nullable=True)
    phone = Column(String(50), nullable=True)
    email = Column(String(200), nullable=True)
    header_text = Column(Text, nullable=True)
    footer_text = Column(Text, nullable=True)

class Fish(Base):
    __tablename__ = "fish"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    price_per_kg = Column(Numeric(12, 2), nullable=False, default=0)
    active = Column(Integer, nullable=False, default=1)

class Invoice(Base):
    __tablename__ = "invoices"
    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String(50), nullable=False, unique=True, index=True)
    customer_name = Column(String(200), nullable=True)
    invoice_date = Column(DateTime, nullable=False, default=datetime.utcnow)
    subtotal = Column(Numeric(12, 2), nullable=False, default=0)
    discount = Column(Numeric(12, 2), nullable=False, default=0)
    total = Column(Numeric(12, 2), nullable=False, default=0)
    note = Column(Text, nullable=True)
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan")

class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False)
    fish_id = Column(Integer, ForeignKey("fish.id", ondelete="SET NULL"), nullable=True)
    fish_name = Column(String(120), nullable=False)
    weight = Column(Numeric(12, 3), nullable=False)
    weight_unit = Column(String(10), nullable=False)
    weight_kg = Column(Numeric(12, 3), nullable=False)
    price_per_kg = Column(Numeric(12, 2), nullable=False)
    total = Column(Numeric(12, 2), nullable=False)
    invoice = relationship("Invoice", back_populates="items")
