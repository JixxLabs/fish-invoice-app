import { useEffect, useMemo, useRef, useState } from "react"
import html2canvas from "html2canvas"
import { Plus, Trash2, Settings, Fish as FishIcon, FileText, LayoutDashboard, Download, Eye, Save, RefreshCw, X, ChevronDown, Smartphone } from "lucide-react"

//const API = import.meta.env.VITE_API_URL || "http://localhost:8000/api"
const API = "https://fish-invoice-app-2.onrender.com/api"

type Fish = { id:number; name:string; price_per_kg:number; active:number }
type SettingsType = { id:number; shop_name:string; logo_url?:string; address?:string; phone?:string; email?:string; header_text?:string; footer_text?:string }
type WeightUnit = "kg"|"g"|"ton"
type DraftItem = { fish_id:number|null; fish_name:string; weight:string; weight_unit:WeightUnit; price_per_kg:string }
type Invoice = { id:number; invoice_number:string; customer_name?:string; invoice_date:string; subtotal:number; discount:number; total:number; note?:string; items:Array<{id:number; fish_id:number|null; fish_name:string; weight:number; weight_unit:string; weight_kg:number; price_per_kg:number; total:number}> }
type BeforeInstallPromptEvent = Event & { prompt:()=>Promise<void>; userChoice:Promise<{outcome:"accepted"|"dismissed"}> }

async function api<T>(path:string, options:RequestInit={}) {
  const res = await fetch(API + path, {headers:{"Content-Type":"application/json", ...(options.headers||{})}, ...options})
  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    try { const d = await res.json(); msg = d.detail || msg } catch {}
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

const money = (n:number) => new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:2}).format(n)
const today = () => new Date().toLocaleDateString("en-IN")
const weightToKg = (weight:number, unit:string) => unit === "ton" ? weight * 1000 : unit === "g" ? weight / 1000 : weight
const weightLabel = (unit:string) => unit === "ton" ? "TON" : unit === "g" ? "GM" : "KG"
const displayFishName = (name:string) => name.replace(/\s*[—–-]\s*₹?\s*[\d,]+(?:\.\d+)?\s*\/\s*kg.*$/i, "").trim()

type DropdownOption = { value:string; label:string }

function Dropdown({value, options, placeholder, onChange}:{value:string, options:DropdownOption[], placeholder:string, onChange:(value:string)=>void}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const selected = options.find(option=>option.value===value)

  useEffect(()=>{
    const close = (event:MouseEvent) => {
      if(ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  },[])

  return <div className="select-wrap" ref={ref}>
    <button type="button" className={`input select-control select-trigger ${open?"select-open":""}`} onClick={()=>setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>
      <span className={selected ? "truncate" : "text-slate-500"}>{selected?.label || placeholder}</span>
      <ChevronDown className="select-icon" size={17} aria-hidden="true"/>
    </button>
    {open && <div className="select-menu" role="listbox">
      {options.map(option=><button type="button" role="option" aria-selected={option.value===value} className={`select-option ${option.value===value?"select-option-active":""}`} key={option.value} onClick={()=>{onChange(option.value);setOpen(false)}}>{option.label}</button>)}
    </div>}
  </div>
}

function InvoicePaper({invoice, settings}:{invoice:Invoice, settings:SettingsType}) {
  return <div id="invoice-paper" className="bg-white text-slate-900 p-4 sm:p-8 w-[794px] max-w-full mx-auto">
    <div className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-5">
      <div className="flex items-center gap-4">
        {settings.logo_url ? <img src={settings.logo_url} className="invoice-logo h-16 w-16 rounded-xl object-contain border" /> : <div className="invoice-logo h-16 w-16 rounded-xl bg-slate-900 text-white grid place-items-center"><FishIcon /></div>}
        <div>
          <h1 className="invoice-heading text-2xl font-black break-words">{settings.shop_name}</h1>
          {settings.header_text && <p className="text-sm text-slate-600">{settings.header_text}</p>}
          {settings.address && <p className="text-sm text-slate-600">{settings.address}</p>}
          {settings.phone && <p className="text-sm text-slate-600">Phone: {settings.phone}</p>}
        </div>
      </div>
      <div className="text-right">
        <div className="text-xs uppercase tracking-widest text-slate-500">Invoice</div>
        <div className="text-xl font-black">{invoice.invoice_number}</div>
        <div className="text-sm text-slate-600">{new Date(invoice.invoice_date).toLocaleString("en-IN")}</div>
      </div>
    </div>
    <div className="py-5 flex justify-between text-sm">
      <div><span className="font-semibold">Customer:</span> {invoice.customer_name || "Walk-in Customer"}</div>
    </div>
    <table className="w-full text-sm">
      <thead><tr className="border-y border-slate-300">
        <th className="py-3 text-left">Fish</th><th className="py-3 text-right">Weight</th><th className="py-3 text-right">Rate / KG</th><th className="py-3 text-right">Total</th>
      </tr></thead>
      <tbody>{invoice.items.map(i=><tr key={i.id} className="border-b border-slate-100">
        <td className="py-3">{i.fish_name}</td><td className="py-3 text-right">{i.weight} {weightLabel(i.weight_unit)}</td><td className="py-3 text-right">{money(Number(i.price_per_kg))}</td><td className="py-3 text-right font-semibold">{money(Number(i.total))}</td>
      </tr>)}</tbody>
    </table>
    <div className="ml-auto w-full max-w-72 pt-5 space-y-2 text-sm">
      <div className="flex justify-between"><span>Subtotal</span><b>{money(Number(invoice.subtotal))}</b></div>
      <div className="flex justify-between"><span>Discount</span><b>{money(Number(invoice.discount))}</b></div>
      <div className="border-t-2 border-slate-900 pt-3 flex justify-between text-lg"><span className="font-black">TOTAL</span><b>{money(Number(invoice.total))}</b></div>
    </div>
    {invoice.note && <div className="mt-7 border-t pt-4"><div className="font-semibold">Note</div><div className="text-sm text-slate-600 whitespace-pre-wrap">{invoice.note}</div></div>}
    <div className="mt-10 border-t pt-4 text-center text-xs text-slate-500">{settings.footer_text || "Thank you for your business!"}</div>
  </div>
}

function InvoicePreviewModal({invoice, settings, onClose, onDownload}:{invoice:Invoice, settings:SettingsType, onClose:()=>void, onDownload:()=>void}) {
  return <div className="preview-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label="Invoice preview">
    <div className="flex max-h-[calc(100vh-1rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[calc(100vh-3rem)]" onClick={e=>e.stopPropagation()}>
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <div><h2 className="font-black">Invoice Preview</h2><p className="text-xs text-slate-500">{invoice.invoice_number}</p></div>
        <button className="btn-secondary px-3" onClick={onClose} aria-label="Close invoice preview"><X size={18}/></button>
      </div>
      <div className="preview-scroll min-h-0 overflow-auto bg-slate-100 p-1 sm:p-4"><InvoicePaper invoice={invoice} settings={settings}/></div>
      <div className="shrink-0 border-t border-slate-200 p-3"><button className="btn-primary w-full" onClick={onDownload}><Download size={17}/>Download PNG</button></div>
    </div>
  </div>
}

export default function App() {
  const [page, setPage] = useState<"dashboard"|"invoice"|"fish"|"settings">("dashboard")
  const [fish, setFish] = useState<Fish[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [settings, setSettings] = useState<SettingsType>({id:0,shop_name:"Fish Market"})
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice|null>(null)
  const [previewInvoice, setPreviewInvoice] = useState<Invoice|null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent|null>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [items, setItems] = useState<DraftItem[]>([{fish_id:null, fish_name:"", weight:"", weight_unit:"kg", price_per_kg:""}])
  const [customer, setCustomer] = useState("")
  const [discount, setDiscount] = useState("0")
  const [note, setNote] = useState("")
  const [search, setSearch] = useState("")

  const refresh = async () => {
    setLoading(true); setError("")
    try {
      const [f, inv, s] = await Promise.all([api<Fish[]>("/fish"), api<Invoice[]>("/invoices"), api<SettingsType>("/settings")])
      setFish(f.map(item=>({...item,name:displayFishName(item.name)}))); setInvoices(inv); setSettings(s)
    } catch(e:any) { setError(e.message) } finally { setLoading(false) }
  }
  useEffect(()=>{refresh()},[])
  useEffect(()=>{
    const standalone = window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & {standalone?: boolean}).standalone)
    setIsInstalled(standalone)
    const handleInstalled = () => setIsInstalled(true)
    window.addEventListener("appinstalled", handleInstalled)
    return () => window.removeEventListener("appinstalled", handleInstalled)
  },[])
  useEffect(()=>{
    const handleInstall = (event:Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", handleInstall)
    return () => window.removeEventListener("beforeinstallprompt", handleInstall)
  },[])
  useEffect(()=>{
    if(!previewInvoice) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = previousOverflow }
  },[previewInvoice])

  const subtotal = useMemo(()=>items.reduce((sum,i)=>{
    const w = Number(i.weight)||0, p = Number(i.price_per_kg)||0
    return sum + weightToKg(w, i.weight_unit)*p
  },0),[items])
  const total = Math.max(0, subtotal - (Number(discount)||0))

  const installApp = async () => {
    if(installPrompt) {
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
      return
    }
    alert("To install Fish Invoice, open your browser menu and choose 'Add to Home screen' or 'Install app'.")
  }

  const addItem = () => setItems([...items,{fish_id:null,fish_name:"",weight:"",weight_unit:"kg",price_per_kg:""}])
  const updateItem = (idx:number, patch:Partial<DraftItem>) => setItems(items.map((x,i)=>i===idx?{...x,...patch}:x))
  const chooseFish = (idx:number, id:string) => {
    if(!id) return updateItem(idx,{fish_id:null,fish_name:"",price_per_kg:""})
    const f=fish.find(x=>x.id===Number(id))!
    updateItem(idx,{fish_id:f.id,fish_name:displayFishName(f.name),price_per_kg:String(f.price_per_kg)})
  }

  const saveInvoice = async () => {
    setError("")
    const valid=items.filter(i=>i.fish_name && Number(i.weight)>0 && Number(i.price_per_kg)>=0)
    if(!valid.length){setError("Add at least one fish item with valid weight.");return}
    try {
      setLoading(true)
      const inv=await api<Invoice>("/invoices",{method:"POST",body:JSON.stringify({
        customer_name:customer || null, discount:Number(discount)||0, note:note||null,
        items:valid.map(i=>({fish_id:i.fish_id,fish_name:i.fish_name,weight:Number(i.weight),weight_unit:i.weight_unit,price_per_kg:Number(i.price_per_kg)}))
      })})
      setInvoices([inv,...invoices]); setSelectedInvoice(inv)
      setPreviewInvoice(inv)
      setItems([{fish_id:null,fish_name:"",weight:"",weight_unit:"kg",price_per_kg:""}]); setCustomer("");setDiscount("0");setNote("")
      setPage("invoice")
    } catch(e:any){setError(e.message)} finally{setLoading(false)}
  }

  const downloadPNG = async (invoice:Invoice) => {
    setSelectedInvoice(invoice)
    await new Promise(r=>setTimeout(r,50))
    const el=document.getElementById("invoice-paper")
    if(!el) return
    const canvas=await html2canvas(el,{scale:2,backgroundColor:"#ffffff",useCORS:true})
    const a=document.createElement("a");a.download=`${invoice.invoice_number}.png`;a.href=canvas.toDataURL("image/png");a.click()
  }

  const saveSettings = async () => {
    try {setLoading(true); const s=await api<SettingsType>("/settings",{method:"PUT",body:JSON.stringify(settings)});setSettings(s);alert("Settings saved.")}catch(e:any){setError(e.message)}finally{setLoading(false)}
  }

  const deleteInvoice = async(id:number) => {
    if(!confirm("Delete this invoice?"))return
    try{await api(`/invoices/${id}`,{method:"DELETE"});setInvoices(invoices.filter(x=>x.id!==id));if(selectedInvoice?.id===id)setSelectedInvoice(null);if(previewInvoice?.id===id)setPreviewInvoice(null)}catch(e:any){setError(e.message)}
  }

  const nav=[
    ["dashboard","Dashboard",LayoutDashboard],["invoice","New Invoice",FileText],["fish","Fish Master",FishIcon],["settings","Shop Settings",Settings]
  ] as const

  return <div className="min-h-screen">
    <header className="bg-slate-950 text-white">
      <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><div className="h-10 w-10 rounded-xl bg-white/10 grid place-items-center"><FishIcon size={21}/></div><div><div className="font-black">Fish Invoice</div><div className="text-xs text-slate-400">Billing Management</div></div></div>
        <div className="flex items-center gap-2">
          {!isInstalled && <button className="btn bg-white/10 hover:bg-white/20 text-white" onClick={installApp}><Smartphone size={16}/><span className="hidden sm:inline">Install App</span><span className="sm:hidden">Install</span></button>}
          <button className="btn bg-white/10 hover:bg-white/20 text-white" onClick={refresh}><RefreshCw size={16}/><span className="hidden sm:inline">{loading?"Loading":"Refresh"}</span></button>
        </div>
      </div>
    </header>

    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
      <div className="grid grid-cols-2 gap-2 pb-4 sm:flex sm:flex-wrap">{nav.map(([key,label,Icon])=><button key={key} onClick={()=>setPage(key)} className={`btn w-full sm:w-auto whitespace-nowrap ${page===key?"bg-slate-900 text-white":"btn-secondary"}`}><Icon size={17}/>{label}</button>)}</div>
      {error && <div className="mb-5 rounded-xl bg-red-50 border border-red-200 text-red-700 p-3">{error}</div>}

      {page==="dashboard" && <div className="space-y-6">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="card p-5"><div className="text-sm text-slate-500">Bills</div><div className="text-3xl font-black mt-1">{invoices.length}</div></div>
          <div className="card p-5"><div className="text-sm text-slate-500">Total Sales</div><div className="text-3xl font-black mt-1">{money(invoices.reduce((s,x)=>s+Number(x.total),0))}</div></div>
          <div className="card p-5"><div className="text-sm text-slate-500">Active Fish</div><div className="text-3xl font-black mt-1">{fish.length}</div></div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="text-lg font-black">Recent Bills</h2><button className="btn-primary" onClick={()=>setPage("invoice")}><Plus size={17}/>New Bill</button></div>
          <input className="input mb-4" placeholder="Search invoice or customer..." value={search} onChange={e=>setSearch(e.target.value)}/>
          <div className="overflow-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b"><th className="p-3">Invoice</th><th className="p-3">Customer</th><th className="p-3">Date</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody>{invoices.filter(x=>`${x.invoice_number} ${x.customer_name||""}`.toLowerCase().includes(search.toLowerCase())).map(x=><tr key={x.id} className="border-b last:border-0"><td className="p-3 font-bold">{x.invoice_number}</td><td className="p-3">{x.customer_name||"Walk-in"}</td><td className="p-3">{new Date(x.invoice_date).toLocaleDateString("en-IN")}</td><td className="p-3 text-right font-bold">{money(Number(x.total))}</td><td className="p-3"><div className="flex justify-end gap-2"><button className="btn-secondary px-3" onClick={()=>setPreviewInvoice(x)} aria-label={`Preview ${x.invoice_number}`}><Eye size={15}/></button><button className="btn-secondary px-3" onClick={()=>downloadPNG(x)} aria-label={`Download ${x.invoice_number}`}><Download size={15}/></button><button className="btn-danger px-3" onClick={()=>deleteInvoice(x.id)} aria-label={`Delete ${x.invoice_number}`}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>
        </div>
      </div>}

      {page==="invoice" && <div className="grid xl:grid-cols-[1.35fr_.85fr] gap-6">
        <div className="card p-5">
          <div className="flex justify-between items-center mb-5"><div><h2 className="text-xl font-black">Create New Bill</h2><p className="text-sm text-slate-500">Add fish, weight and rate.</p></div><button className="btn-secondary" onClick={()=>{setSelectedInvoice(null);setItems([{fish_id:null,fish_name:"",weight:"",weight_unit:"kg",price_per_kg:""}])}}>Clear</button></div>
          <div className="grid md:grid-cols-2 gap-4 mb-6"><div><label className="label">Customer</label><input className="input" placeholder="Walk-in Customer" value={customer} onChange={e=>setCustomer(e.target.value)}/></div><div><label className="label">Date</label><input className="input" value={today()} readOnly/></div></div>
          <div className="space-y-3">{items.map((item,idx)=><div key={idx} className="grid grid-cols-1 sm:grid-cols-[1.3fr_.8fr_.6fr_.8fr_auto] gap-2 items-end border-b pb-3">
            <div className="sm:col-span-1"><label className="label">Fish</label><Dropdown value={item.fish_id ? String(item.fish_id) : ""} placeholder="Select fish" options={fish.map(f=>({value:String(f.id),label:displayFishName(f.name)}))} onChange={id=>chooseFish(idx,id)}/></div>
            <div className="grid grid-cols-2 sm:contents gap-2">
              <div><label className="label">Weight</label><input type="number" min="0" step="0.001" className="input" placeholder="0" value={item.weight} onChange={e=>updateItem(idx,{weight:e.target.value})}/></div>
              <div><label className="label">Unit</label><Dropdown value={item.weight_unit} placeholder="Select unit" options={[{value:"kg",label:"KG"},{value:"g",label:"Gram"},{value:"ton",label:"Ton"}]} onChange={unit=>updateItem(idx,{weight_unit:unit as WeightUnit})}/></div>
            </div>
            <div><label className="label">Rate/KG</label><input type="number" min="0" className="input" value={item.price_per_kg} onChange={e=>updateItem(idx,{price_per_kg:e.target.value})}/></div>
            <button className="btn-danger w-full sm:w-auto px-3" onClick={()=>setItems(items.filter((_,i)=>i!==idx))}><Trash2 size={17}/><span className="sm:hidden">Remove item</span></button>
            <div className="col-span-full text-right text-sm font-bold text-slate-600">Line total: {money(weightToKg(Number(item.weight)||0,item.weight_unit)*(Number(item.price_per_kg)||0))}</div>
          </div>)}</div>
          <button className="btn-secondary mt-4" onClick={addItem}><Plus size={17}/>Add Fish</button>
          <div className="grid md:grid-cols-2 gap-4 mt-6"><div><label className="label">Note</label><textarea className="input min-h-28" placeholder="Optional note..." value={note} onChange={e=>setNote(e.target.value)}/></div><div className="card bg-slate-50 p-4 space-y-3"><div className="flex justify-between"><span>Subtotal</span><b>{money(subtotal)}</b></div><div className="flex items-center justify-between gap-4"><span>Discount</span><input className="input max-w-32" type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)}/></div><div className="border-t pt-3 flex justify-between text-xl"><b>Total</b><b>{money(total)}</b></div></div></div>
          <button className="btn-primary mt-6 w-full" disabled={loading} onClick={saveInvoice}><Save size={17}/>Save Bill</button>
        </div>
      </div>}

      {page==="fish" && <FishManager fish={fish} refresh={refresh}/>}
      {page==="settings" && <div className="card p-6 max-w-3xl"><h2 className="text-xl font-black mb-1">Shop Settings</h2><p className="text-sm text-slate-500 mb-6">These details appear on the invoice.</p><div className="grid md:grid-cols-2 gap-4">
        {([["shop_name","Shop Name"],["logo_url","Logo URL"],["phone","Contact Number"],["email","Email"]] as const).map(([k,l])=><div key={k}><label className="label">{l}</label><input className="input" value={(settings as any)[k]||""} onChange={e=>setSettings({...settings,[k]:e.target.value})}/></div>)}
        <div className="md:col-span-2"><label className="label">Address</label><textarea className="input" value={settings.address||""} onChange={e=>setSettings({...settings,address:e.target.value})}/></div>
        <div><label className="label">Invoice Header</label><input className="input" value={settings.header_text||""} onChange={e=>setSettings({...settings,header_text:e.target.value})}/></div>
        <div><label className="label">Invoice Footer</label><input className="input" value={settings.footer_text||""} onChange={e=>setSettings({...settings,footer_text:e.target.value})}/></div>
      </div><button className="btn-primary mt-6" onClick={saveSettings}><Save size={17}/>Save Settings</button></div>}
    </div>
    {previewInvoice && <InvoicePreviewModal invoice={previewInvoice} settings={settings} onClose={()=>setPreviewInvoice(null)} onDownload={()=>downloadPNG(previewInvoice)}/>}
  </div>
}

function FishManager({fish,refresh}:{fish:Fish[],refresh:()=>Promise<void>}) {
  const [name,setName]=useState("");const [price,setPrice]=useState("");const [editing,setEditing]=useState<number|null>(null);const [error,setError]=useState("")
  const save=async()=>{try{setError("");if(!name.trim())return;const body={name:name.trim(),price_per_kg:Number(price)||0};await api(editing?`/fish/${editing}`:"/fish",{method:editing?"PUT":"POST",body:JSON.stringify(body)});setName("");setPrice("");setEditing(null);await refresh()}catch(e:any){setError(e.message)}}
  const edit=(f:Fish)=>{setEditing(f.id);setName(f.name);setPrice(String(f.price_per_kg))}
  const remove=async(id:number)=>{if(!confirm("Delete this fish?"))return;await api(`/fish/${id}`,{method:"DELETE"});await refresh()}
  return <div className="card p-6"><div className="flex justify-between mb-5"><div><h2 className="text-xl font-black">Fish Master</h2><p className="text-sm text-slate-500">Manage default price per KG.</p></div></div>{error&&<div className="bg-red-50 text-red-700 p-3 rounded-xl mb-4">{error}</div>}
    <div className="grid md:grid-cols-[1fr_220px_auto] gap-3 mb-6">
      <div><label className="label">Fish Name</label><input className="input" value={name} onChange={e=>setName(e.target.value)} placeholder="Rohu"/></div>
      <div><label className="label">Price / KG</label><input className="input" type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)} placeholder="220"/></div>
      <button className="btn-primary w-full md:w-auto md:self-end" onClick={save}>{editing?"Update":"Add Fish"}</button>
    </div>
    <div className="overflow-x-auto">
      <table className="fish-table w-full text-sm">
        <colgroup><col className="fish-name-column"/><col className="fish-price-column"/><col className="fish-actions-column"/></colgroup>
        <thead><tr className="border-b text-left"><th className="p-3">Fish</th><th className="p-3">Price/KG</th><th className="p-3 text-right">Actions</th></tr></thead>
        <tbody>{fish.map(f=><tr key={f.id} className="border-b last:border-0"><td className="p-3 font-semibold break-words">{displayFishName(f.name)}</td><td className="p-3 whitespace-nowrap">{money(Number(f.price_per_kg))}</td><td className="p-3"><div className="flex flex-wrap justify-end gap-1"><button className="btn-secondary px-2 py-2 text-xs sm:px-3 sm:py-2 sm:text-sm" onClick={()=>edit(f)}>Edit</button><button className="btn-danger px-2 py-2 text-xs sm:px-3 sm:py-2 sm:text-sm" onClick={()=>remove(f.id)}>Delete</button></div></td></tr>)}</tbody>
      </table>
    </div>
  </div>
}
