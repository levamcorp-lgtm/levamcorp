'use client'
import { useState } from 'react'
import { useEffect, Suspense } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { createClient } from '../../../lib/supabase'
import JsBarcode from 'jsbarcode'

const ADMIN_EMAILS = ['levamcorp@gmail.com', 'leopoldo@levamcorp.com']
const ACCENT = '#2F7DF6'
const DEEP = '#1B5FD1'
const AVATAR_COLORS = ['#2F7DF6', '#7C3AED', '#0E9A5A', '#B45309', '#DB2777', '#0284C7']
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
const avatarColor = (name) => { let h = 0; for (const c of (name || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return AVATAR_COLORS[h % AVATAR_COLORS.length] }
const Avatar = ({ name, size = 30 }) => (
  <span style={{ flex: 'none', width: size, height: size, borderRadius: '50%', background: avatarColor(name), color: '#fff', display: 'grid', placeItems: 'center', fontSize: size * 0.37, fontWeight: 700 }}>{initials(name)}</span>
)

const PAYMENT_METHODS = [
  { value:'credit_card', label:'Credit Card' },
  { value:'debit_card',  label:'Debit Card' },
  { value:'ach',         label:'ACH Transfer' },
  { value:'wire',        label:'Wire Transfer' },
]

const STATUS_COLOR = { new:'#2d7dd2', review:'#c49a00', confirmed:'#534ab7', dispatched:'#2a7d4f', completed:'#2a7d4f', cancelled:'#e74c3c' }
const STATUS_LABEL = { new:'New', review:'In review', confirmed:'Confirmed', dispatched:'Dispatched', completed:'Completed', cancelled:'Cancelled' }
const STATUS_BADGE = {
  new:        { bg: '#fee2e2', ink: '#991b1b', edge: '#dc2626' },
  review:     { bg: '#fde68a', ink: '#7c4a03', edge: '#f59e0b' },
  confirmed:  { bg: '#e8f0ff', ink: DEEP,      edge: ACCENT },
  dispatched: { bg: '#e8f0ff', ink: DEEP,      edge: ACCENT },
  completed:  { bg: '#dcfce7', ink: '#166534', edge: 'transparent' },
  cancelled:  { bg: '#f1f2f5', ink: '#6b7280', edge: 'transparent' },
}
const NEXT_STATUS  = { new:'review', review:'confirmed', confirmed:'dispatched', dispatched:'completed' }
const NEXT_LABEL   = { new:'Move to review →', review:'Confirm order →', confirmed:'Mark dispatched →', dispatched:'Mark completed →' }

const NAV_GROUPS_BASE = [
  { label: 'Day to day work', items: [
    { label: 'Dashboard', code: 'DB', href: '/admin/dashboard' },
    { label: 'Online Office', code: 'OC', href: '/admin/office' },
    { label: 'Applications', code: 'AP', href: '/admin/applications' },
    { label: 'Orders', code: 'OR', href: '/admin/orders' },
    { label: 'Payments', code: 'PY', href: '/admin/payments' },
    { label: 'Messages', code: 'MS', href: '/admin/messages' },
  ]},
  { label: 'Catalog and clients', items: [
    { label: 'Products', code: 'PR', href: '/admin/products' },
    { label: 'Clients', code: 'CL', href: '/admin/clients' },
    { label: 'Invoices', code: 'IN', href: '/admin/invoices' },
    { label: 'Offers', code: 'OF', href: '/admin/offers' },
  ]},
  { label: 'Money and growth', items: [
    { label: 'Profit report', code: 'PF', href: '/admin/profit' },
    { label: 'Analytics', code: 'AN', href: '/admin/insights' },
    { label: 'Marketing', code: 'MK', href: '/admin/marketing' },
    { label: 'Walmart', code: 'WM', href: '/admin/walmart' },
    { label: 'Recruit', code: 'RC', href: '/admin/recruit' },
  ]},
]

const fmt  = (d) => d ? new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : '—'
const fmtL = (d) => d ? new Date(d).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) : '—'
const money = (n) => '$'+(parseFloat(n)||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})

function ItemThumb({ url, name, size = 44 }) {
  return url ? (
    <img src={url} alt={name || ''} style={{ width: size, height: size, objectFit: 'contain', background: '#fff', border: '1px solid #e2e4e9', borderRadius: 8, flexShrink: 0 }} />
  ) : (
    <div style={{ width: size, height: size, display: 'grid', placeItems: 'center', background: '#f1f2f5', border: '1px solid #e2e4e9', borderRadius: 8, flexShrink: 0, fontSize: size > 36 ? 13 : 10, fontWeight: 700, color: '#8b909a' }}>{(name || '?').charAt(0).toUpperCase()}</div>
  )
}
const short = (n) => '$'+Math.round(n||0).toLocaleString('en-US')
const inp = { width:'100%', background:'#f7f8fa', border:'1px solid #d9dce2', color:'#16181d', fontSize:13, padding:'9px 11px', borderRadius:7, outline:'none', fontFamily:'inherit', boxSizing:'border-box' }

function Sidebar({ open, setOpen, pathname, badges }) {
  const navGroups = NAV_GROUPS_BASE.map(g => ({
    label: g.label,
    items: g.items.map(n => {
      const active = n.href === pathname
      const meta = badges[n.label] || {}
      const badge = active ? '' : (meta.badge || '')
      const urgent = !active && meta.urgent
      return {
        label: n.label, code: n.code, href: n.href,
        bg: active ? '#16181d' : 'transparent',
        ink: active ? '#ffffff' : '#3d4652',
        weight: active ? 700 : 500,
        iconBg: active ? ACCENT : urgent ? '#fde68a' : '#eef0f4',
        iconInk: active ? '#ffffff' : urgent ? '#7c4a03' : '#6b7280',
        badge,
        badgeBg: badge ? (urgent ? '#fde68a' : '#eef0f4') : 'transparent',
        badgeInk: badge ? (urgent ? '#7c4a03' : '#6b7280') : 'transparent',
        collapsedDot: !open && urgent,
      }
    })
  }))
  return (
    <div data-scroll className="ado-sidebar" style={{ position: 'sticky', top: 0, alignSelf: 'stretch', maxHeight: '100vh', overflowY: 'auto', overflowX: 'hidden', background: '#ffffff', borderRight: '1px solid #e2e4e9' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: open ? 'space-between' : 'center', gap: 12, padding: '16px 14px 17px', borderBottom: '1px solid #e2e4e9' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <span style={{ flex: 'none', display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 8, background: '#16181d' }}><img src="/levamcorp-mark-white.png" alt="Levam Corp" style={{ width: 20, height: 'auto' }} /></span>
          {open && (
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 16, fontWeight: 700, letterSpacing: '-.015em', whiteSpace: 'nowrap' }}>Levam Corp</span>
              <span style={{ display: 'block', paddingTop: 3, fontSize: 12.5, color: '#6b7280', whiteSpace: 'nowrap' }}>Admin console</span>
            </span>
          )}
        </span>
        {open && <button type="button" onClick={() => setOpen(false)} aria-label="Collapse menu" title="Collapse menu" style={{ flex: 'none', border: '1px solid #d9dce2', borderRadius: 7, background: '#ffffff', cursor: 'pointer', width: 32, height: 32, display: 'grid', placeItems: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 15, color: '#47505e' }}>‹</button>}
      </div>
      {!open && (
        <div style={{ padding: '12px 0 4px', display: 'flex', justifyContent: 'center' }}>
          <button type="button" onClick={() => setOpen(true)} aria-label="Expand menu" title="Expand menu" style={{ border: '1px solid #d9dce2', borderRadius: 7, background: '#ffffff', cursor: 'pointer', width: 38, height: 34, display: 'grid', placeItems: 'center', fontFamily: "'JetBrains Mono',monospace", fontSize: 15, color: '#47505e' }}>›</button>
        </div>
      )}
      <div style={{ padding: '14px 10px 20px' }}>
        {navGroups.map(g => (
          <div key={g.label} style={{ paddingBottom: 18 }}>
            {open ? (
              <div style={{ padding: '0 8px 8px', fontSize: 11.5, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: '#9aa0aa', whiteSpace: 'nowrap' }}>{g.label}</div>
            ) : (
              <div style={{ margin: '0 8px 10px', height: 1, background: '#e8eaee' }} />
            )}
            {g.items.map(n => (
              <Link key={n.label} href={n.href} title={n.badge ? `${n.label} · ${n.badge}` : n.label} style={{ display: 'flex', alignItems: 'center', justifyContent: open ? 'space-between' : 'center', gap: 11, padding: open ? '9px 10px' : '9px 0', marginBottom: 3, borderRadius: 8, background: n.bg, color: n.ink, fontSize: 15, fontWeight: n.weight, letterSpacing: '-.01em', position: 'relative' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                  <span style={{ flex: 'none', display: 'grid', placeItems: 'center', width: 26, height: 26, borderRadius: 6, background: n.iconBg, color: n.iconInk, fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: 11 }}>{n.code}</span>
                  {open && <span style={{ whiteSpace: 'nowrap' }}>{n.label}</span>}
                </span>
                {open && n.badge && <span style={{ flex: 'none', fontFamily: "'JetBrains Mono',monospace", fontSize: 11.5, fontWeight: 700, padding: '3px 7px 4px', borderRadius: 5, background: n.badgeBg, color: n.badgeInk }}>{n.badge}</span>}
                {n.collapsedDot && <span style={{ position: 'absolute', top: 5, right: 5, width: 8, height: 8, borderRadius: '50%', background: '#dc2626', border: '2px solid #ffffff' }} />}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function AdminOrders() {
  return (
    <Suspense fallback={null}>
      <AdminOrdersInner />
    </Suspense>
  )
}

function AdminOrdersInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [orders,   setOrders]   = useState([])
  const [clients,  setClients]  = useState([])
  const [products, setProducts] = useState([])
  const [payments, setPayments] = useState([])
  const [credits,  setCredits]  = useState([])
  const [applyingCredit, setApplyingCredit] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sel,     setSel]     = useState(null)
  const [search,  setSearch]  = useState('')
  const [stage,   setStage]   = useState('Needs action')
  const [sort,    setSort]    = useState('Newest')
  const [tab,     setTab]     = useState('Items')
  // sub-forms
  const [showETA,      setShowETA]      = useState(false)
  const [showPayment,  setShowPayment]  = useState(false)
  const [showUnits,    setShowUnits]    = useState(false)
  const [showAddItem,  setShowAddItem]  = useState(false)
  const [etaForm,      setEtaForm]      = useState({eta:'',eta_notes:''})
  const [payForm,      setPayForm]      = useState({amount:'',notes:''})
  const [unitItems,    setUnitItems]    = useState([])
  const [addItemForm,  setAddItemForm]  = useState({productId:'',search:'',quantity:'1',unitPrice:''})
  const [saving,       setSaving]       = useState(false)
  const [uploadingBol, setUploadingBol]  = useState(false)
  const [sendingConfirmEmail, setSendingConfirmEmail] = useState(false)
  const [linkBankForm, setLinkBankForm] = useState({ bank_name: '', account_name: '', account_number: '', routing_number: '' })
  // new order (admin entering a WhatsApp/off-portal deal for an existing client)
  const [showNewOrder,   setShowNewOrder]   = useState(false)
  const [creatingOrder,  setCreatingOrder]  = useState(false)
  const [noClientId,     setNoClientId]     = useState(null)
  const [noClientSearch, setNoClientSearch] = useState('')
  const [noItems,        setNoItems]        = useState([])
  const [noItemForm,     setNoItemForm]     = useState({ productId:'', search:'', quantity:'1', unitPrice:'' })
  const [noPaymentMethod,setNoPaymentMethod]= useState('')
  const [noDeliveryFee,  setNoDeliveryFee]  = useState('')
  const [noNotify,       setNoNotify]       = useState(true)

  useEffect(() => {
    const sb = createClient()
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user || !ADMIN_EMAILS.includes(data.user.email)) { window.location.href='/admin'; return }
      await reload(sb)
    })
  }, [])

  useEffect(() => {
    const clientId = searchParams.get('client')
    if (!clientId || !clients.length) return
    const c = clients.find(c => String(c.id) === clientId)
    if (!c) return
    resetNewOrder()
    setNoClientId(c.id)
    setShowNewOrder(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients])

  const reload = async (sb) => {
    sb = sb || createClient()
    const [{ data: o }, { data: c }, { data: p }, { data: pay }, { data: cr }] = await Promise.all([
      sb.from('orders').select('*, order_items(*)').order('submitted_at',{ascending:false}),
      sb.from('clients').select('*'),
      sb.from('products').select('id,name,sku,price,cost_price,image_url').order('name'),
      sb.from('payments').select('*').order('created_at',{ascending:false}),
      sb.from('client_credits').select('*').order('created_at',{ascending:false}),
    ])
    setOrders(o||[])
    setClients(c||[])
    setProducts(p||[])
    setPayments(pay||[])
    setCredits(cr||[])
    setLoading(false)
  }

  const applyCreditToOrder = async (credit, order) => {
    if (applyingCredit) return
    setApplyingCredit(true)
    const sb = createClient()
    const { data: row, error } = await sb.from('client_credits')
      .update({ applied_order_id: order.id, applied_at: new Date().toISOString() })
      .eq('id', credit.id).select().single()
    if (error) { alert(`Couldn't apply the credit: ${error.message}`); setApplyingCredit(false); return }
    setCredits(prev => prev.map(c => c.id === row.id ? row : c))
    setApplyingCredit(false)
  }

  const unapplyCredit = async (credit) => {
    if (applyingCredit) return
    setApplyingCredit(true)
    const sb = createClient()
    const { data: row, error } = await sb.from('client_credits')
      .update({ applied_order_id: null, applied_at: null })
      .eq('id', credit.id).select().single()
    if (error) { alert(`Couldn't undo: ${error.message}`); setApplyingCredit(false); return }
    setCredits(prev => prev.map(c => c.id === row.id ? row : c))
    setApplyingCredit(false)
  }

  // sign -1 = stock leaving the warehouse (an order gained these items), +1 = stock coming back (an order lost/cancelled these items)
  const adjustStock = async (sb, items, sign) => {
    const deltaByProduct = {}
    for (const item of items) {
      deltaByProduct[item.product_id] = (deltaByProduct[item.product_id] || 0) + sign * item.quantity
    }
    for (const [productId, delta] of Object.entries(deltaByProduct)) {
      const prod = products.find(p => p.id === productId)
      if (!prod) continue
      await sb.from('products').update({ stock: Math.max(0, (prod.stock || 0) + delta) }).eq('id', productId)
    }
    setProducts(prev => prev.map(p => deltaByProduct[p.id] !== undefined ? { ...p, stock: Math.max(0, (p.stock || 0) + deltaByProduct[p.id]) } : p))
  }

  const addOrderItem = async () => {
    const product = products.find(p => p.id === addItemForm.productId)
    if (!product) { alert('Pick a product first'); return }
    const quantity  = parseInt(addItemForm.quantity) || 1
    const unitPrice = parseFloat(addItemForm.unitPrice)
    if (!(unitPrice >= 0)) { alert('Enter a unit price'); return }
    setSaving(true)
    const sb = createClient()
    const { data: newItem, error } = await sb.from('order_items').insert([{
      order_id: sel.id,
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku || '—',
      quantity,
      unit_price: unitPrice,
    }]).select().single()
    if (error || !newItem) {
      console.error('add order item failed', error)
      alert(`Couldn't add the item: ${error?.message || 'unknown error'}${error?.details ? '\n' + error.details : ''}`)
      setSaving(false)
      return
    }
    await adjustStock(sb, [newItem], -1)
    const updatedItems = [...(sel.order_items || []), newItem]
    const newTotal = updatedItems.reduce((s,i)=>s+(i.unit_price*i.quantity),0)
    await sb.from('orders').update({total:newTotal}).eq('id',sel.id)
    setOrders(prev => prev.map(o => o.id===sel.id ? {...o, total:newTotal, order_items:updatedItems} : o))
    setSel(prev => ({...prev, total:newTotal, order_items:updatedItems}))
    setAddItemForm({productId:'',search:'',quantity:'1',unitPrice:''})
    setSaving(false)
  }

  const removeOrderItem = async (itemId) => {
    if (!confirm('Remove this item from the order?')) return
    setSaving(true)
    const sb = createClient()
    const removedItem = (sel.order_items || []).find(i => i.id === itemId)
    const { error } = await sb.from('order_items').delete().eq('id', itemId)
    if (error) {
      console.error('remove order item failed', error)
      alert(`Couldn't remove the item: ${error.message}`)
      setSaving(false)
      return
    }
    if (removedItem) await adjustStock(sb, [removedItem], 1)
    const updatedItems = (sel.order_items || []).filter(i => i.id !== itemId)
    const newTotal = updatedItems.reduce((s,i)=>s+(i.unit_price*i.quantity),0)
    await sb.from('orders').update({total:newTotal}).eq('id',sel.id)
    setOrders(prev => prev.map(o => o.id===sel.id ? {...o, total:newTotal, order_items:updatedItems} : o))
    setSel(prev => ({...prev, total:newTotal, order_items:updatedItems}))
    setSaving(false)
  }

  const resetNewOrder = () => {
    setNoClientId(null); setNoClientSearch(''); setNoItems([])
    setNoItemForm({ productId:'', search:'', quantity:'1', unitPrice:'' })
    setNoPaymentMethod(''); setNoDeliveryFee('')
    setNoNotify(true)
  }

  const addNewOrderItem = () => {
    const product = products.find(p => p.id === noItemForm.productId)
    if (!product) { alert('Pick a product first'); return }
    const quantity  = parseInt(noItemForm.quantity) || 1
    const unitPrice = parseFloat(noItemForm.unitPrice)
    if (!(unitPrice >= 0)) { alert('Enter a unit price'); return }
    setNoItems(prev => [...prev, { product_id: product.id, product_name: product.name, product_sku: product.sku || '—', quantity, unit_price: unitPrice }])
    setNoItemForm({ productId:'', search:'', quantity:'1', unitPrice:'' })
  }

  const removeNewOrderItem = (idx) => setNoItems(prev => prev.filter((_, i) => i !== idx))

  const createOrder = async () => {
    const client = clients.find(c => c.id === noClientId)
    if (!client) { alert('Select a client first'); return }
    if (!noItems.length) { alert('Add at least one item'); return }
    setCreatingOrder(true)
    const sb = createClient()
    const subtotal = noItems.reduce((s,i) => s + i.unit_price * i.quantity, 0)
    const deliveryFee = parseFloat(noDeliveryFee) || 0
    const total = subtotal + deliveryFee
    const notesParts = [
      `Email: ${client.email}`,
      `Items: ${noItems.map(i => `${i.product_name} x${i.quantity}`).join(', ')}`,
    ]
    if (deliveryFee > 0) notesParts.push(`Delivery fee: ${money(deliveryFee)}`)
    if (noPaymentMethod) notesParts.push(`Payment: ${PAYMENT_METHODS.find(m=>m.value===noPaymentMethod)?.label}`)
    notesParts.push('Entered by admin — WhatsApp order')
    const { data: order, error } = await sb.from('orders').insert([{
      status: 'new',
      subtotal,
      total,
      notes: notesParts.join(' | '),
    }]).select().single()
    if (error || !order) {
      console.error('admin order creation failed', error)
      alert(`Couldn't create the order: ${error?.message || 'unknown error'}`)
      setCreatingOrder(false)
      return
    }
    const { error: itemsError } = await sb.from('order_items').insert(
      noItems.map(i => ({ order_id: order.id, product_id: i.product_id, product_name: i.product_name, product_sku: i.product_sku, quantity: i.quantity, unit_price: i.unit_price }))
    )
    if (itemsError) {
      console.error('admin order_items insert failed', itemsError)
      alert(`Order #${order.order_number} was created, but the items failed to save: ${itemsError.message}`)
      await reload(sb)
      setShowNewOrder(false)
      setCreatingOrder(false)
      return
    }
    await adjustStock(sb, noItems, -1)
    if (noPaymentMethod) {
      await sb.from('payments').insert([{
        order_id: order.id,
        amount: total,
        status: 'requested',
        payment_method: noPaymentMethod,
        client_email: client.email,
        notes: `Payment request for order #${order.order_number} | Entered by admin — WhatsApp order`,
      }]).then(({ error: payError }) => { if (payError) console.error('admin payment row failed', payError) })
    }
    if (noNotify) {
      const invoiceNum = `LC-${Math.floor(20000 + Math.random() * 9999)}`
      await fetch('/api/send-order-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order,
          items: noItems.map(i => ({ product_name: i.product_name, product_sku: i.product_sku, quantity: i.quantity, unit_price: i.unit_price })),
          clientEmail: client.email, invoiceNum, total,
        })
      }).catch(() => {})
    }
    await reload(sb)
    setSel({ ...order, order_items: noItems })
    setTab('Items')
    setShowNewOrder(false)
    resetNewOrder()
    setCreatingOrder(false)
  }

  const logout = async () => { await createClient().auth.signOut(); window.location.href='/admin' }

  // get client record for an order
  const clientFor = (order) => {
    const email = (order.notes||'').split('Email: ')[1]?.split(/[\s,|]/)[0]?.trim() || ''
    return clients.find(c => c.email?.toLowerCase() === email.toLowerCase()) || null
  }

  // real product photo for a line item — order_items doesn't store one, so join back to products
  const imageFor = (item) => (products.find(p => p.id === item.product_id) || products.find(p => p.name === item.product_name))?.image_url || null

  // what we pay the supplier for a line item — order_items doesn't store cost either, so join
  // back to the same product record and read its cost_price (set on the Products page); null
  // when the product was deleted/renamed since or never had a cost set, so it can be called out
  // instead of silently treated as $0 profit
  const costFor = (item) => {
    const p = products.find(p => p.id === item.product_id) || products.find(p => p.name === item.product_name)
    return p && p.cost_price != null ? parseFloat(p.cost_price) : null
  }

  const updateStatus = async (orderId, status) => {
    const sb = createClient()
    const order = orders.find(o => o.id === orderId) || (sel?.id === orderId ? sel : null)
    const items = order?.order_items || []
    const wasCancelled = order?.status === 'cancelled'
    await sb.from('orders').update({status}).eq('id', orderId)
    if (status === 'cancelled' && !wasCancelled) await adjustStock(sb, items, 1)
    else if (wasCancelled && status !== 'cancelled') await adjustStock(sb, items, -1)
    setOrders(prev => prev.map(o => o.id===orderId ? {...o,status} : o))
    setSel(prev => prev?.id===orderId ? {...prev,status} : prev)
  }

  const saveETA = async () => {
    setSaving(true)
    await createClient().from('orders').update({eta:etaForm.eta||null, eta_notes:etaForm.eta_notes}).eq('id',sel.id)
    await reload(); setSel(prev=>({...prev,...etaForm})); setShowETA(false); setSaving(false)
  }

  const savePayment = async () => {
    if (!payForm.amount) return
    setSaving(true)
    const sb = createClient()
    const newPaid = (parseFloat(sel.amount_paid)||0) + parseFloat(payForm.amount)
    const log = `${new Date().toLocaleDateString()}: ${money(payForm.amount)}${payForm.notes?' — '+payForm.notes:''}`
    const newNotes = sel.payment_notes ? sel.payment_notes+'\n'+log : log
    await sb.from('orders').update({amount_paid:newPaid, payment_notes:newNotes}).eq('id',sel.id)
    await reload(); setSel(prev=>({...prev,amount_paid:newPaid,payment_notes:newNotes}))
    setPayForm({amount:'',notes:''}); setShowPayment(false); setSaving(false)
  }

  const confirmPayment = async (payment) => {
    if (!payment) return
    if (!confirm('Mark this payment as confirmed? This clears it from the "payment proofs to confirm" queue.')) return
    setSaving(true)
    const sb = createClient()
    const { error } = await sb.from('payments').update({ status: 'paid' }).eq('id', payment.id)
    if (error) {
      console.error('confirm payment failed', error)
      alert(`Couldn't confirm the payment: ${error.message}`)
      setSaving(false)
      return
    }
    setPayments(prev => prev.map(p => p.id === payment.id ? { ...p, status: 'paid' } : p))
    setSaving(false)
  }

  const generateConfirmLink = async () => {
    if (!linkBankForm.bank_name || !linkBankForm.account_name || !linkBankForm.account_number) { alert('Fill in the bank, account name and account number the client should pay into.'); return }
    setSaving(true)
    const sb = createClient()
    const token = crypto.randomUUID().replace(/-/g, '')
    const now = new Date().toISOString()
    const patch = {
      confirm_token: token, confirm_sent_at: now,
      confirm_bank_name: linkBankForm.bank_name, confirm_bank_account_name: linkBankForm.account_name,
      confirm_bank_account_number: linkBankForm.account_number, confirm_bank_routing: linkBankForm.routing_number || null,
    }
    const { error } = await sb.from('orders').update(patch).eq('id', sel.id)
    if (error) {
      console.error('generate confirm link failed', error)
      alert(`Couldn't generate the link: ${error.message}`)
      setSaving(false)
      return
    }
    setOrders(prev => prev.map(o => o.id === sel.id ? { ...o, ...patch } : o))
    setSel(prev => ({ ...prev, ...patch }))
    setLinkBankForm({ bank_name: '', account_name: '', account_number: '', routing_number: '' })
    setSaving(false)
  }

  const sendConfirmLinkEmail = async () => {
    const confirmUrl = `https://www.levamcorp.com/confirm-order?token=${sel.confirm_token}`
    const email = selClient?.email || (sel.notes || '').split('Email: ')[1]?.split(/[\s,|]/)[0]?.trim()
    if (!email) { alert("No email on file for this client."); return }
    setSendingConfirmEmail(true)
    await fetch('/api/send-order-confirm-link-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email, businessName: selClient?.business_name, contactName: selClient?.contact_name,
        orderNumber: sel.order_number, confirmUrl, total: sel.total, itemCount: sel.order_items?.length || 0,
      }),
    }).catch(() => {})
    setSendingConfirmEmail(false)
    alert(`Sent to ${email}.`)
  }

  const saveUnits = async () => {
    if (!unitItems.length) return
    setSaving(true)
    const sb = createClient()
    const cleaned = unitItems.map(i => ({
      id: i.id,
      product_id: i.product_id,
      product_name: i.product_name,
      product_sku: i.product_sku || '—',
      quantity: parseInt(i.quantity) || 1,
      unit_price: parseFloat(i.unit_price) || 0,
    }))
    for (const item of cleaned) {
      const { error } = await sb.from('order_items').update({
        product_id: item.product_id,
        product_name: item.product_name,
        product_sku: item.product_sku,
        quantity: item.quantity,
        unit_price: item.unit_price,
      }).eq('id', item.id)
      if (error) {
        console.error('update order item failed', error)
        alert(`Couldn't save "${item.product_name}": ${error.message}`)
        setSaving(false)
        return
      }
    }
    const newTotal = cleaned.reduce((s,i)=>s+(i.unit_price*i.quantity),0)
    await sb.from('orders').update({total:newTotal}).eq('id',sel.id)
    setOrders(prev => prev.map(o => o.id===sel.id ? {...o, total:newTotal, order_items:cleaned} : o))
    setSel(prev => ({...prev, total:newTotal, order_items:cleaned}))
    setShowUnits(false)
    setSaving(false)
  }

  const openDoc = async (path) => {
    if (!path) return
    const sb = createClient()
    let r = await sb.storage.from('Documents').createSignedUrl(path,3600)
    if (!r.data?.signedUrl) r = await sb.storage.from('documents').createSignedUrl(path,3600)
    if (r.data?.signedUrl) window.open(r.data.signedUrl,'_blank')
  }

  const uploadBol = async (file) => {
    if (!file || !sel) return
    if (file.type !== 'application/pdf' && !file.type.startsWith('image/')) { alert('Please upload a PDF or a photo.'); return }
    if (file.size > 15 * 1024 * 1024) { alert('Max file size is 15MB.'); return }
    setUploadingBol(true)
    const sb = createClient()
    const path = `bol/${sel.order_number}-${Date.now()}-${file.name}`
    const { data, error } = await sb.storage.from('Documents').upload(path, file, { contentType: file.type })
    if (error) {
      console.error('BOL upload failed', error)
      alert(`Couldn't upload: ${error.message}`)
      setUploadingBol(false)
      return
    }
    const { error: updateError } = await sb.from('orders').update({ bol_url: data.path }).eq('id', sel.id)
    if (updateError) {
      console.error('saving bol_url failed', updateError)
      alert(`Uploaded, but couldn't save it to the order: ${updateError.message}`)
      setUploadingBol(false)
      return
    }
    setOrders(prev => prev.map(o => o.id === sel.id ? { ...o, bol_url: data.path } : o))
    setSel(prev => ({ ...prev, bol_url: data.path }))
    setUploadingBol(false)
  }

  const printInvoice = (order) => {
    const c   = clientFor(order)
    const items = order.order_items || []
    const eta   = order.eta ? new Date(order.eta+'T00:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) : null
    const paid  = (parseFloat(order.amount_paid)||0) >= order.total
    const cancelled = order.status === 'cancelled'
    const billName = c?.business_name || (order.notes||'').split('Business: ')[1]?.split(/[|\n]/)[0]?.trim() || 'Client'
    const billLine1 = c?.contact_name || ''
    const billLine2 = c?.address || ''
    const billEmail = c?.email || (order.notes||'').split('Email: ')[1]?.split(/[\s,|]/)[0]?.trim() || ''
    const billTax = [c?.resale_tax_number ? `Resale cert ${c.resale_tax_number}` : null, c?.ein_number ? `EIN ${c.ein_number}` : null].filter(Boolean).join(' · ')
    const stampBg = cancelled ? '#f1f2f5' : paid ? '#dcfce7' : '#fde68a'
    const stampInk = cancelled ? '#6b7280' : paid ? '#166534' : '#92400e'
    const stampText = cancelled ? 'Cancelled · void' : paid ? 'Paid in full' : 'Payment due'
    const html = `<!DOCTYPE html><html><head><title>Invoice ${order.order_number}</title><style>
      body{font-family:-apple-system,Arial,sans-serif;color:#08090b;padding:40px;font-size:13px;max-width:820px;margin:0 auto}
      table{width:100%;border-collapse:collapse}
      th{text-align:left;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#6f6d67;padding:6px 8px;border-bottom:1px solid #08090b}
      td{padding:8px;border-bottom:1px solid rgba(8,9,11,.08);font-size:12px}
      @media print{body{padding:0}}
    </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #08090b;padding-bottom:16px">
        <div style="display:flex;align-items:center;gap:12px">
          <img src="https://www.levamcorp.com/levamcorp-logo_1.png" style="height:44px" alt="Levam Corp" />
          <div><div style="font-weight:700;font-size:16px">Levam Corp Distributors</div><div style="font-size:11px;color:#6f6d67;margin-top:4px">6315 NW 99th Ave, Doral, FL 33178<br>partners@levamcorp.com · (786) 878-4122</div></div>
        </div>
        <div style="text-align:right">
          <div style="font-size:16px;font-weight:700">Invoice #${order.order_number}</div>
          <div style="display:inline-block;margin-top:8px;padding:5px 12px;border-radius:20px;background:${stampBg};color:${stampInk};font-weight:700;font-size:11px">${stampText}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:12px;margin-top:16px;font-size:11px;color:#6f6d67">
        <div><div>Invoice date</div><strong style="color:#08090b">${fmtL(order.submitted_at)}</strong></div>
        <div><div>Order status</div><strong style="color:#08090b">${STATUS_LABEL[order.status]}</strong></div>
        <div><div>Payment due</div><strong style="color:#08090b">${cancelled?'Cancelled – no charge':paid?'Paid in full':'On receipt'}</strong></div>
        <div><div>ETA</div><strong style="color:#08090b">${eta||'—'}</strong></div>
      </div>
      <div style="margin-top:20px"><div style="font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#6f6d67;margin-bottom:6px">Bill to</div>
        <div style="font-weight:700">${billName}</div>
        ${billLine1?`<div style="font-size:12px;color:#47505e">${billLine1}</div>`:''}
        ${billLine2?`<div style="font-size:12px;color:#47505e">${billLine2}</div>`:''}
        ${billEmail?`<div style="font-size:12px;color:#47505e">${billEmail}</div>`:''}
        ${billTax?`<div style="font-size:11px;color:#6f6d67;margin-top:4px">${billTax}</div>`:''}
      </div>
      <table style="margin-top:20px"><thead><tr><th>#</th><th>Description</th><th>SKU</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>${items.map((it,i)=>`<tr><td>${i+1}</td><td>${it.product_name}</td><td>${it.product_sku||'—'}</td><td style="text-align:right">${it.quantity}</td><td style="text-align:right">${money(it.unit_price)}</td><td style="text-align:right">${money(it.unit_price*it.quantity)}</td></tr>`).join('')}</tbody></table>
      <div style="display:flex;justify-content:flex-end;margin-top:16px">
        <div style="width:280px">
          <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12px"><span>Subtotal</span><span>${money(order.subtotal ?? items.reduce((s,i)=>s+i.unit_price*i.quantity,0))}</span></div>
          <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12px;color:#6f6d67"><span>Sales tax · resale exempt</span><span>$0.00</span></div>
          <div style="display:flex;justify-content:space-between;padding-top:8px;margin-top:6px;border-top:1px solid #08090b;font-weight:700;font-size:15px"><span>${cancelled?'Charged':'Total'}</span><span>${cancelled?'$0.00':money(order.total)}</span></div>
        </div>
      </div>
      ${!paid && !cancelled ? `<div style="margin-top:19px;border-left:2px solid #f59e0b;padding:1px 0 2px 12px">
        <div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#92400e">Payment needed to confirm this order</div>
        <div style="padding-top:4px;font-size:11.5px;line-height:1.5;color:#3f3d39">This document is a preliminary invoice. Pricing and availability are held pending payment — the order is confirmed and processed only once we receive and verify full payment. Transfer details are below.</div>
      </div>` : paid ? `<div style="margin-top:19px;border-left:2px solid #16a34a;padding:1px 0 2px 12px">
        <div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#166534">Payment received</div>
        <div style="padding-top:4px;font-size:11.5px;line-height:1.5;color:#3f3d39">Payment has been received and verified. This order is confirmed and scheduled for dispatch from our Doral, FL warehouse.</div>
      </div>` : `<div style="margin-top:19px;border-left:2px solid #9a968e;padding:1px 0 2px 12px">
        <div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#6f6d67">Invoice void</div>
        <div style="padding-top:4px;font-size:11.5px;line-height:1.5;color:#3f3d39">This invoice was cancelled before dispatch and carries no charge. It is retained for records only.</div>
      </div>`}

      ${!paid && !cancelled ? `<div style="margin-top:19px;border:1px solid rgba(8,9,11,.85)">
        <div style="background:#08090b;padding:6px 12px;font-family:monospace;font-size:8px;letter-spacing:0.2em;text-transform:uppercase;color:#8f8c85">Payment instructions</div>
        <div style="background:#f2efe6;padding:10px 12px;display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <div style="font-size:10.5px;color:#5c5a55"><span style="color:#8a8780">Bank: </span><strong style="color:#3f3d39">${order.confirm_bank_name || 'Bank of America'}</strong></div>
          <div style="font-size:10.5px;color:#5c5a55"><span style="color:#8a8780">Account name: </span><strong style="color:#3f3d39">${order.confirm_bank_account_name || 'Levam Corp'}</strong></div>
          <div style="font-size:10.5px;color:#5c5a55"><span style="color:#8a8780">Account #: </span><strong style="color:#3f3d39">${order.confirm_bank_account_number || '898169098220'}</strong></div>
          <div style="font-size:10.5px;color:#5c5a55"><span style="color:#8a8780">Wire routing: </span><strong style="color:#3f3d39">${order.confirm_bank_routing || '026009593'}</strong></div>
        </div>
      </div>` : ''}

      <div style="margin-top:21px;padding-top:9px;border-top:1px solid rgba(8,9,11,.14)">
        <div style="font-family:monospace;font-size:8.5px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#6f6d67;padding-bottom:7px">Terms &amp; conditions</div>
        <div style="font-size:9.5px;line-height:1.55;color:#6f6d67">All sales are final — no returns, exchanges, refunds or cancellations once payment is confirmed. Damaged or defective goods must be reported to partners@levamcorp.com within 48 hours of delivery with photographic evidence. Title passes to buyer on dispatch from Doral, FL. Buyer certifies goods are purchased for resale under a valid resale certificate. Late payments accrue 1.5% monthly interest. Governed by Florida law; venue Miami-Dade County.</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:37px;margin-top:15px">
        <div>
          <div style="height:25px;border-bottom:1px solid #08090b"></div>
          <div style="padding-top:5px;font-family:monospace;font-size:8.5px;letter-spacing:0.16em;text-transform:uppercase;color:#6f6d67">Authorized · Levam Corp Distributors</div>
        </div>
        <div>
          <div style="height:25px;border-bottom:1px solid #08090b"></div>
          <div style="padding-top:5px;font-family:monospace;font-size:8.5px;letter-spacing:0.16em;text-transform:uppercase;color:#6f6d67">Accepted · ${billName}</div>
        </div>
      </div>

      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:21px;margin-top:21px;padding-top:8px;border-top:1px solid rgba(8,9,11,.14);font-family:monospace;font-size:8.5px;letter-spacing:0.16em;text-transform:uppercase;color:#6f6d67">
        <span>Levam Corp Distributors · ${order.order_number} · ${fmtL(order.submitted_at)}</span>
        <span>levamcorp.com</span>
      </div>
    </div>
    </body></html>`

    const w = window.open('','_blank')
    w.document.write(html)
    w.document.close()
    // Wait for the logo (an external image) to actually finish loading before printing —
    // a fixed setTimeout was racing it and printing a blank space where the logo should be
    // whenever the image hadn't loaded yet. `load` fires once every image either loads or
    // fails; the timeout is only a backstop in case `load` never fires for some reason.
    let printed = false
    const doPrint = () => { if (!printed) { printed = true; w.print() } }
    w.addEventListener('load', doPrint)
    setTimeout(doPrint, 1200)
  }

  // Where the pallet is actually going — often not the client's own billing address (e.g. a
  // prep center or FBA warehouse). order.confirmed_address is what the client entered when
  // they confirmed the order's fulfillment details; that's the real destination. Falls back
  // to the client's own address only when nothing more specific was ever captured.
  const shipToFor = (order, c) => ({
    name: c?.business_name || 'Client',
    attn: c?.contact_name || '',
    address: order.confirmed_address || c?.address || '',
    phone: order.confirmed_phone || c?.phone || '',
  })

  const printDeliveryNote = (order) => {
    const c = clientFor(order)
    const items = order.order_items || []
    const to = shipToFor(order, c)
    const pallets = order.shipment_pallets || 1
    const totalUnits = items.reduce((s,i)=>s+(parseInt(i.quantity)||0),0)
    const html = `<!DOCTYPE html><html><head><title>Delivery Note ${order.order_number}</title><style>
      body{font-family:-apple-system,Arial,sans-serif;color:#08090b;padding:40px;font-size:13px;max-width:820px;margin:0 auto}
      table{width:100%;border-collapse:collapse}
      th{text-align:left;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#ffffff;background:#08090b;padding:10px 12px}
      th.num{text-align:right}
      td{padding:12px;border-bottom:1px solid rgba(8,9,11,.08);font-size:13px;vertical-align:top}
      td.num{text-align:right;font-weight:700;white-space:nowrap}
      @media print{body{padding:0}}
    </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #08090b;padding-bottom:16px">
        <img src="https://www.levamcorp.com/levamcorp-logo_1.png" style="height:50px" alt="Levam Corp" />
        <div style="text-align:right">
          <div style="font-family:monospace;font-size:10px;letter-spacing:3px;color:#8a8782;text-transform:uppercase">Doral, FL &middot; Warehouse</div>
          <div style="font-size:22px;font-weight:700;letter-spacing:-0.3px;margin-top:2px">DELIVERY NOTE</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:20px 0">
        <div style="border-left:3px solid #2F7DF6;padding-left:10px"><div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Order / PO #</div><div style="font-size:14px;font-weight:700;margin-top:2px">${order.order_number}</div></div>
        <div style="border-left:3px solid #2F7DF6;padding-left:10px"><div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Delivery Date</div><div style="font-size:14px;font-weight:700;margin-top:2px">${order.eta ? fmtL(order.eta) : fmtL(new Date())}</div></div>
        <div style="border-left:3px solid #2F7DF6;padding-left:10px"><div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Pallets</div><div style="font-size:14px;font-weight:700;margin-top:2px">${pallets} of ${pallets}</div></div>
        <div style="border-left:3px solid #2F7DF6;padding-left:10px"><div style="font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Shipped Via</div><div style="font-size:14px;font-weight:700;margin-top:2px">${order.shipment_notes || 'Freight / LTL'}</div></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:22px">
        <div style="border:1.5px solid #e2e4e9;border-radius:8px;padding:12px 16px 14px">
          <div style="font-family:monospace;font-size:9.5px;font-weight:700;letter-spacing:2px;color:#2F7DF6;text-transform:uppercase">Shipped From</div>
          <div style="font-size:15px;font-weight:700;margin-top:5px">Levam Corp Distributors</div>
          <div style="font-size:12.5px;color:#47505e;margin-top:3px;line-height:1.5">6315 NW 99th Ave<br/>Doral, FL 33178<br/>(786) 878-4122 &middot; partners@levamcorp.com</div>
        </div>
        <div style="border:1.5px solid #e2e4e9;border-radius:8px;padding:12px 16px 14px">
          <div style="font-family:monospace;font-size:9.5px;font-weight:700;letter-spacing:2px;color:#2F7DF6;text-transform:uppercase">Shipped To</div>
          <div style="font-size:15px;font-weight:700;margin-top:5px">${to.name}</div>
          <div style="font-size:12.5px;color:#47505e;margin-top:3px;line-height:1.5">${to.attn ? `Attn: ${to.attn}<br/>` : ''}${to.address || '—'}${to.phone ? `<br/>${to.phone}` : ''}</div>
        </div>
      </div>
      <table><thead><tr><th style="width:14%">Pallet</th><th>Description</th><th class="num" style="width:16%">Quantity</th></tr></thead>
      <tbody>${items.map(it=>`<tr><td>1 of ${pallets}</td><td><strong style="color:#08090b">${it.product_name}</strong>${it.product_sku?`<div style="font-size:11px;color:#8b909a;margin-top:2px">SKU ${it.product_sku}</div>`:''}</td><td class="num">${it.quantity} units</td></tr>`).join('') || `<tr><td colspan="3" style="text-align:center;color:#8b909a">No line items on this order</td></tr>`}</tbody></table>
      <div style="display:flex;justify-content:flex-end;margin:16px 0 26px">
        <div style="width:260px">
          <div style="display:flex;justify-content:space-between;padding:7px 0;font-size:13px;color:#47505e"><span>Total pallets</span><span>${pallets}</span></div>
          <div style="display:flex;justify-content:space-between;border-top:2px solid #08090b;margin-top:4px;padding-top:10px;font-size:16px;font-weight:700"><span>Total units</span><span>${totalUnits}</span></div>
        </div>
      </div>
      <div style="font-size:10.5px;color:#8b909a;background:#f7f8fa;border-radius:6px;padding:10px 14px;margin-bottom:24px">This delivery note confirms the contents shipped under order ${order.order_number}. Please inspect the pallet(s) upon arrival — any damage or shortage must be noted on this form and reported to Levam Corp Distributors within 48 hours of delivery per our standard terms.</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-bottom:20px">
        <div><div style="border-bottom:1.4px solid #16181d;height:38px"></div><label style="display:block;margin-top:5px;font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Received By (Print Name)</label></div>
        <div><div style="border-bottom:1.4px solid #16181d;height:38px"></div><label style="display:block;margin-top:5px;font-family:monospace;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#8b909a;text-transform:uppercase">Signature &amp; Date</label></div>
      </div>
      <div style="border-top:1px solid #e2e4e9;padding-top:12px;font-size:9.5px;color:#8b909a;text-align:center">Levam Corp Distributors &middot; 6315 NW 99th Ave, Doral, FL 33178 &middot; (786) 878-4122 &middot; www.levamcorp.com</div>
    </body></html>`
    const w = window.open('','_blank')
    w.document.write(html)
    w.document.close()
    // Wait for the logo (an external image) to actually finish loading before printing —
    // a fixed setTimeout was racing it and printing a blank space where the logo should be
    // whenever the image hadn't loaded yet. `load` fires once every image either loads or
    // fails; the timeout is only a backstop in case `load` never fires for some reason.
    let printed = false
    const doPrint = () => { if (!printed) { printed = true; w.print() } }
    w.addEventListener('load', doPrint)
    setTimeout(doPrint, 1200)
  }

  // Rebuilt after the user sent a real FedEx return label as a reference ("te voy a mandar
  // un ejemplo a ver si entiendes... ahora entiendes?"): no boxes, no rounded corners, no
  // colored accents, no fake decorative bars standing in for a barcode — just plain text,
  // bold where it matters (the recipient, the quantity), thin horizontal rules between
  // sections, and a real scannable barcode. The barcode is rendered with the `jsbarcode`
  // package directly onto a detached canvas and embedded as a data: URL, instead of a
  // <script src="cdn..."> tag inside the printed document — that would need the print
  // window to reach an external CDN and finish loading before `.print()` fires, which is
  // both slower and a point of failure a synchronous, already-bundled render doesn't have.
  const printPalletLabel = (order) => {
    const c = clientFor(order)
    const items = order.order_items || []
    const to = shipToFor(order, c)
    const pallets = order.shipment_pallets || 1
    const totalUnits = items.reduce((s,i)=>s+(parseInt(i.quantity)||0),0)
    const productLine = items.map(it=>it.product_name).join('; ') || 'See delivery note'

    const canvas = document.createElement('canvas')
    JsBarcode(canvas, order.order_number, { format: 'CODE128', displayValue: true, fontSize: 13, height: 46, margin: 0, textMargin: 4 })
    const barcodeSrc = canvas.toDataURL('image/png')

    const labelHtml = (n) => `<div style="width:4in;height:6in;padding:0.2in;display:flex;flex-direction:column;font-family:Helvetica,Arial,sans-serif;color:#000;box-sizing:border-box;page-break-after:always">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <img src="https://www.levamcorp.com/levamcorp-logo_1.png" style="height:0.4in;width:auto" alt="Levam Corp" />
          <span style="font-size:10px;font-weight:700;letter-spacing:1.5px;color:#6b7280;text-transform:uppercase">Pallet Label</span>
        </div>
        <hr style="border:none;border-top:2.2px solid #000;margin:0.12in 0 0.1in" />
        <div style="font-size:11px;line-height:1.35"><b>FROM:</b> Levam Corp Distributors<br/>6315 NW 99th Ave<br/>Doral, FL 33178<br/>US &middot; (786) 878-4122</div>
        <hr style="border:none;border-top:1.6px solid #000;margin:0.1in 0" />
        <div style="display:flex">
          <span style="font-size:15px;font-weight:700;margin-right:6px">TO</span>
          <div style="font-size:17px;font-weight:700;line-height:1.32">
            <div>${to.name}</div>
            ${to.attn ? `<div style="font-size:15px">Attn: ${to.attn}</div>` : ''}
            <div>${to.address || ''}</div>
            ${to.phone ? `<div style="font-size:13px;font-weight:400;margin-top:2px">${to.phone}</div>` : ''}
          </div>
        </div>
        <hr style="border:none;border-top:1.6px solid #000;margin:0.1in 0" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:11px">
          <div>ORDER: ${order.order_number}</div>
          <div>DATE: ${fmt(new Date())}</div>
          <div>SHIP VIA: ${order.shipment_notes || 'Freight / LTL'}</div>
        </div>
        <hr style="border:none;border-top:1.6px solid #000;margin:0.1in 0" />
        <div style="font-size:11px;line-height:1.4"><b>CONTENTS:</b> ${productLine}</div>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:0.08in">
          <div><span style="font-size:9.5px;font-weight:700;letter-spacing:1px;color:#6b7280;text-transform:uppercase;display:block">Quantity</span><span style="font-size:22px;font-weight:700">${totalUnits} units</span></div>
          <div style="text-align:right"><span style="font-size:9.5px;font-weight:700;letter-spacing:1px;color:#6b7280;text-transform:uppercase;display:block">Pallet</span><span style="font-size:22px;font-weight:700">${n} of ${pallets}</span></div>
        </div>
        <div style="margin-top:auto">
          <hr style="border:none;border-top:1.6px solid #000;margin:0.1in 0" />
          <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:13px;font-weight:700">ORDER #</span><span style="font-size:24px;font-weight:700;letter-spacing:1px">${order.order_number.slice(-4)}</span></div>
          <div style="text-align:center;margin-top:0.1in"><img src="${barcodeSrc}" style="width:100%;height:auto" /></div>
        </div>
      </div>`
    const html = `<!DOCTYPE html><html><head><title>Pallet Label ${order.order_number}</title><style>
      @page{size:4in 6in;margin:0}
      body{margin:0}
    </style></head><body>${Array.from({length:pallets},(_,i)=>labelHtml(i+1)).join('')}</body></html>`
    const w = window.open('','_blank')
    w.document.write(html)
    w.document.close()
    // Same fix as the other three print functions — wait for the logo to actually finish
    // loading instead of a fixed timeout racing it (the barcode itself is a synchronous
    // data: URL already, so it isn't affected, only the logo is).
    let printed = false
    const doPrint = () => { if (!printed) { printed = true; w.print() } }
    w.addEventListener('load', doPrint)
    setTimeout(doPrint, 1200)
  }

  const printCreditCardAuth = (order) => {
    const c = clientFor(order)
    const html = `<!DOCTYPE html><html><head><title>Credit Card Authorization — ${order.order_number}</title><style>
      body{font-family:Helvetica,Arial,sans-serif;color:#16181d;font-size:10.5px;line-height:1.45;padding:0.35in 0.6in;max-width:7.5in;margin:0 auto}
      .box{border:2.5px solid #08090b;border-radius:4px;padding:7px 10px 9px;margin-bottom:8px}
      .lbl{font-family:monospace;font-size:9px;font-weight:700;letter-spacing:2px;color:#08090b;text-transform:uppercase}
      .line{border-bottom:1px solid #16181d;height:20px;margin-top:3px}
      .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .grid4{display:grid;grid-template-columns:1.3fr .8fr .8fr .9fr;gap:14px}
      @media print{body{padding:0}}
    </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #08090b;padding-bottom:14px;margin-bottom:16px">
        <img src="https://www.levamcorp.com/levamcorp-logo_1.png" style="height:54px" alt="Levam Corp" />
        <div style="text-align:right;font-size:9.5px;color:#47505e;line-height:1.55"><strong style="color:#08090b;font-size:11px;display:block">Levam Corp Distributors</strong>6315 NW 99th Ave, Doral, FL 33178<br/>(786) 878-4122 &middot; partners@levamcorp.com</div>
      </div>
      <div style="text-align:center;margin-bottom:18px"><h1 style="margin:0;font-size:18px;font-weight:700">CREDIT CARD AUTHORIZATION FORM</h1><p style="margin:4px 0 0;font-size:10px;color:#6b7280">Please complete, sign, and return this form with the required attachments before this order is processed.</p></div>
      <div class="box"><span class="lbl">Cardholder &amp; Order</span><div class="grid2" style="margin-top:6px"><div><div style="font-size:9px;color:#8b909a">Full legal name</div><div style="font-weight:700">${c?.contact_name||''}</div></div><div><div style="font-size:9px;color:#8b909a">Company</div><div style="font-weight:700">${c?.business_name||''}</div></div></div></div>
      <div class="box"><span class="lbl">Card Information</span><div class="grid4" style="margin-top:8px"><div><div class="lbl" style="font-size:8px">Card Number</div><div class="line"></div></div><div><div class="lbl" style="font-size:8px">Exp (MM/YY)</div><div class="line"></div></div><div><div class="lbl" style="font-size:8px">CVV</div><div class="line"></div></div><div><div class="lbl" style="font-size:8px">Billing ZIP</div><div class="line"></div></div></div></div>
      <div class="box"><span class="lbl">Transaction</span><div class="grid2" style="margin-top:6px"><div><div style="font-size:9px;color:#8b909a">Order / Invoice #</div><div style="font-weight:700">${order.order_number}</div></div><div><div style="font-size:9px;color:#8b909a">Amount to charge</div><div style="font-weight:700">${money(order.total)}</div></div></div></div>
      <div style="font-size:9.3px;color:#3f3d39;line-height:1.55;background:#f7f8fa;border:1px solid #e2e4e9;border-radius:6px;padding:10px 12px;margin-bottom:14px">
        <p style="margin:0 0 6px">I, the undersigned, certify that I am the authorized holder of the credit/debit card described above, and I hereby authorize <strong>Levam Corp Distributors</strong> to charge the card listed above for order ${order.order_number} in the amount of ${money(order.total)}.</p>
        <p style="margin:0 0 6px">I understand and agree that <strong>all sales are final</strong>. No chargebacks will be accepted for an order authorized under this form; I agree to resolve any dispute directly with Levam Corp Distributors before contacting my card issuer.</p>
        <p style="margin:0">I understand that providing false or stolen card information, or disputing a legitimate authorized charge in bad faith, may be reported and pursued as fraud under applicable law.</p>
      </div>
      <div class="grid2" style="margin-bottom:16px"><div><div class="line" style="height:30px"></div><label class="lbl" style="font-size:8px;display:block;margin-top:4px">Cardholder Signature</label></div><div><div class="line" style="height:30px"></div><label class="lbl" style="font-size:8px;display:block;margin-top:4px">Date</label></div></div>
      <div class="box"><span class="lbl">Required Attachments</span><div style="margin-top:6px;font-size:10px;display:flex;flex-direction:column;gap:5px"><div>☐ <strong>Government-issued photo ID</strong> matching the cardholder name above.</div><div>☐ <strong>Copy of the card (front)</strong> with all digits except the last 4 covered.</div></div></div>
      <div style="text-align:center;font-size:9px;color:#8b909a;margin-top:10px">Levam Corp Distributors &middot; 6315 NW 99th Ave, Doral, FL 33178 &middot; partners@levamcorp.com</div>
    </body></html>`
    const w = window.open('','_blank')
    w.document.write(html)
    w.document.close()
    // Wait for the logo (an external image) to actually finish loading before printing —
    // a fixed setTimeout was racing it and printing a blank space where the logo should be
    // whenever the image hadn't loaded yet. `load` fires once every image either loads or
    // fails; the timeout is only a backstop in case `load` never fires for some reason.
    let printed = false
    const doPrint = () => { if (!printed) { printed = true; w.print() } }
    w.addEventListener('load', doPrint)
    setTimeout(doPrint, 1200)
  }

  const exportCSV = (list) => {
    const header = ['Order number','Date','Client','Contact','Items','Units','Amount','Payment','Stage']
    const rows = list.map(o => {
      const c = clientFor(o)
      return [
        o.order_number, fmt(o.submitted_at),
        c?.business_name || '—', c?.contact_name || '—',
        (o.order_items||[]).map(i=>`${i.product_name} x${i.quantity}`).join('; ') || 'No products added',
        (o.order_items||[]).reduce((s,i)=>s+i.quantity,0),
        (o.total||0).toFixed(2), payStatusFor(o), STATUS_LABEL[o.status],
      ]
    })
    const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `orders-${new Date().toISOString().slice(0,10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Real 3-way payment signal, combining the admin's own manual amount_paid ledger with the
  // client-facing payments-table proof flow — the two coexist in this schema, neither alone tells the full story.
  const paymentByOrderId = {}
  payments.forEach(p => { if (p.order_id && !paymentByOrderId[p.order_id]) paymentByOrderId[p.order_id] = p })
  const payStatusFor = (order) => {
    const paid = parseFloat(order.amount_paid) || 0
    if (paid >= order.total && order.total > 0) return 'Paid'
    if (paymentByOrderId[order.id]?.status === 'processing') return 'Proof sent'
    return paid > 0 ? 'Partial' : 'Unpaid'
  }
  const PAY_BADGE = { Paid: { bg:'#dcfce7', ink:'#166534' }, 'Proof sent': { bg:'#e8f0ff', ink:DEEP }, Partial: { bg:'#fde68a', ink:'#7c4a03' }, Unpaid: { bg:'#fee2e2', ink:'#991b1b' } }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#f4f5f7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: '"Helvetica Neue",Helvetica,Arial,sans-serif' }}>
      <style>{`@keyframes spin { to{transform:rotate(360deg)} }`}</style>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 32, height: 32, margin: '0 auto 14px', border: '3px solid #e2e4e9', borderTopColor: ACCENT, borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
        <div style={{ fontSize: 13, color: '#6b7280' }}>Loading orders…</div>
      </div>
    </div>
  )

  // ── Derived view data ────────────────────────────────────────────────────
  const needsAction = orders.filter(o => ['new','review','confirmed','dispatched'].includes(o.status))
  const delivered = orders.filter(o => o.status === 'completed')
  const cancelled = orders.filter(o => o.status === 'cancelled')
  const revenueOrders = orders.filter(o => ['confirmed','dispatched','completed'].includes(o.status))
  const revenue = revenueOrders.reduce((s,o)=>s+(o.total||0),0)

  const stageDefs = [
    { key: 'Needs action', label: 'Needs you now', n: needsAction.length, sub: needsAction.length ? `Ready to move · ${short(needsAction.reduce((a,o)=>a+(o.total||0),0))}` : 'Nothing waiting', dot: '#f59e0b', strong: true },
    { key: 'All', label: 'All orders', n: orders.length, sub: 'Everything ever placed', dot: '#c9ced6' },
    { key: 'Delivered', label: 'Completed', n: delivered.length, sub: `${short(delivered.reduce((a,o)=>a+(o.total||0),0))} delivered`, dot: '#16a34a' },
    { key: 'Cancelled', label: 'Cancelled', n: cancelled.length, sub: 'Not counted in revenue', dot: '#c9ced6' },
    { key: 'Revenue', label: 'Revenue to date', n: short(revenue), sub: 'Confirmed, dispatched or completed', dot: ACCENT, isMoney: true },
  ]

  let list = orders.slice()
  if (stage === 'Needs action') list = needsAction.slice()
  else if (stage === 'Delivered') list = delivered.slice()
  else if (stage === 'Cancelled') list = cancelled.slice()

  const q = search.trim().toLowerCase()
  if (q) list = list.filter(o => (o.order_number + ' ' + (clientFor(o)?.business_name||'') + ' ' + (clientFor(o)?.contact_name||'') + ' ' + (o.notes||'')).toLowerCase().includes(q))

  if (sort === 'Biggest') list = [...list].sort((a,b) => (b.total||0) - (a.total||0))
  else if (sort === 'Client') list = [...list].sort((a,b) => (clientFor(a)?.business_name||'').localeCompare(clientFor(b)?.business_name||''))

  const titleMap = { 'Needs action': 'Orders that need you', All: 'All orders', Delivered: 'Completed orders', Cancelled: 'Cancelled orders' }
  const cols = '168px minmax(140px, 1.1fr) minmax(160px, 1.6fr) 62px 104px 104px 130px 92px'

  const sc = sel ? (STATUS_COLOR[sel.status]||'#888') : '#888'
  const paid = parseFloat(sel?.amount_paid)||0
  const balance = Math.max(0,(sel?.total||0)-paid)
  const selClient = sel ? clientFor(sel) : null
  const selPayment = sel ? paymentByOrderId[sel.id] : null
  const deliveryFeeFrom = (order) => { const m = (order?.notes||'').match(/Delivery fee:\s*\$([\d,.]+)/); return m ? parseFloat(m[1].replace(/,/g,'')) : 0 }
  const clientOrders = selClient ? orders.filter(o => clientFor(o)?.id === selClient.id) : []
  const clientLifetime = clientOrders.filter(o => o.status !== 'cancelled').reduce((s,o)=>s+(o.total||0),0)

  const shellCols = sidebarOpen ? 'clamp(226px, 18vw, 262px) minmax(0, 1fr)' : '76px minmax(0, 1fr)'
  const badges = {
    Orders: { badge: String(needsAction.length), urgent: needsAction.length > 0 },
    Clients: { badge: String(clients.length) },
  }

  return (
    <div style={{ background: '#f4f5f7', minHeight: '100vh', color: '#16181d', fontFamily: '"Helvetica Neue",Helvetica,Arial,sans-serif' }}>
      <style>{`
        .lc-mono { font-family:'JetBrains Mono','SF Mono',ui-monospace,Menlo,monospace; }
        @keyframes spin { to{transform:rotate(360deg)} }
        .ado-shell { display:grid; grid-template-columns:${shellCols}; align-items:start; }
        @media(max-width:860px){ .ado-shell { grid-template-columns:1fr !important; } .ado-sidebar { position:relative !important; max-height:none !important; } }
        [data-scroll]::-webkit-scrollbar { width:8px; height:8px; }
        [data-scroll]::-webkit-scrollbar-thumb { background: rgba(22,24,29,0.22); border-radius:4px; }
        a { text-decoration:none; }
      `}</style>

      <div className="ado-shell">
        <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} pathname={pathname} badges={badges} />

        {/* MAIN */}
        <div style={{ minWidth: 0 }}>
          <div style={{ position: 'sticky', top: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '13px clamp(14px,2.4vw,28px)', background: '#ffffff', borderBottom: '1px solid #e2e4e9' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' }}>Orders</span>
              <span style={{ fontSize: 14, color: '#6b7280' }}>{needsAction.length} order{needsAction.length !== 1 ? 's' : ''} waiting on you · {short(revenue)} collected to date</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button onClick={() => { resetNewOrder(); setShowNewOrder(true) }} style={{ padding: '9px 15px 10px', borderRadius: 8, background: ACCENT, color: '#fff', fontSize: 14, fontWeight: 700, border: 'none', cursor: 'pointer' }}>+ New order</button>
              <button onClick={() => exportCSV(list)} style={{ padding: '9px 14px 10px', border: '1px solid #d9dce2', borderRadius: 8, fontSize: 14, fontWeight: 600, color: '#47505e', background: 'transparent', cursor: 'pointer' }}>↓ Export CSV</button>
              <button onClick={logout} style={{ padding: '9px 14px 10px', border: '1px solid #d9dce2', borderRadius: 8, fontSize: 14, fontWeight: 600, color: '#47505e', background: 'transparent', cursor: 'pointer' }}>Sign out</button>
            </div>
          </div>

          <div style={{ padding: 'clamp(16px,2.2vw,24px) clamp(14px,2.4vw,28px) clamp(44px,6vh,70px)', display: 'flex', flexDirection: 'column', gap: 'clamp(14px,1.8vw,20px)' }}>

            {/* STAGE CARDS */}
            <div>
              <div style={{ paddingBottom: 11 }}>
                <span style={{ display: 'block', fontSize: 17, fontWeight: 700, letterSpacing: '-.02em' }}>Where all {orders.length} orders stand</span>
                <span style={{ display: 'block', paddingTop: 4, fontSize: 14, color: '#6b7280' }}>Click a box to see only those orders</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(178px, 1fr))', gap: 'clamp(10px,1.2vw,14px)' }}>
                {stageDefs.map(s => {
                  const on = s.key === stage
                  const clickable = s.key !== 'Revenue'
                  return (
                    <button key={s.key} type="button" onClick={() => clickable && setStage(s.key)} style={{ textAlign: 'left', cursor: clickable ? 'pointer' : 'default', border: `1px solid ${on ? '#16181d' : s.strong ? '#f3d9a4' : '#e2e4e9'}`, borderRadius: 12, background: on ? '#16181d' : s.strong ? '#fffbf2' : '#ffffff', padding: '14px 15px 15px', boxShadow: '0 1px 2px rgba(16,24,40,0.04)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-.01em', color: on ? '#ffffff' : '#16181d' }}>{s.label}</span>
                        <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.dot }} />
                      </span>
                      <span className="lc-mono" style={{ display: 'block', paddingTop: 9, fontWeight: 700, fontSize: 30, letterSpacing: '-.04em', color: on ? '#ffffff' : s.strong ? '#b45309' : '#16181d' }}>{s.n}</span>
                      <span style={{ display: 'block', paddingTop: 6, fontSize: 13.5, color: '#6b7280' }}>{s.sub}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* LIST */}
            <div style={{ background: '#ffffff', border: '1px solid #e2e4e9', borderRadius: 12, boxShadow: '0 1px 2px rgba(16,24,40,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '14px 16px 15px', borderBottom: '1px solid #e2e4e9' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-.02em' }}>{titleMap[stage] || 'All orders'}</span>
                  <span style={{ fontSize: 14, color: '#6b7280' }}>Showing {list.length}{q ? ` matching "${search}"` : ''}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by order number or client" style={{ width: 'clamp(200px,26vw,320px)', padding: '9px 12px 10px', border: '1px solid #d9dce2', borderRadius: 8, fontSize: 14, color: '#16181d', background: '#ffffff' }} />
                  <span style={{ display: 'flex', alignItems: 'center', gap: 1, border: '1px solid #d9dce2', borderRadius: 8, overflow: 'hidden', background: '#f7f8fa' }}>
                    {['Newest','Biggest','Client'].map(label => {
                      const on = sort === label
                      return <button key={label} type="button" onClick={() => setSort(label)} style={{ border: 0, cursor: 'pointer', padding: '9px 13px 10px', background: on ? '#ffffff' : 'transparent', color: on ? '#16181d' : '#6b7280', fontSize: 13.5, fontWeight: on ? 700 : 500 }}>{label}</button>
                    })}
                  </span>
                </span>
              </div>

              <div data-scroll style={{ overflowX: 'auto', minWidth: 0 }}>
                <div style={{ minWidth: 1010 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 12, alignItems: 'center', padding: '11px 16px 12px', borderBottom: '1px solid #e2e4e9', background: '#fafbfc', fontSize: 13, fontWeight: 700, color: '#6b7280' }}>
                    <span>Order</span><span>Client</span><span>What they ordered</span><span style={{ textAlign: 'right' }}>Units</span><span style={{ textAlign: 'right' }}>Amount</span><span>Payment</span><span>Stage</span><span style={{ textAlign: 'center' }}>Open</span>
                  </div>
                  {list.length === 0 ? (
                    <div style={{ padding: '2.5rem 16px', textAlign: 'center', fontSize: 13, color: '#8b909a' }}>No orders here</div>
                  ) : list.map(o => {
                    const dim = o.status === 'cancelled'
                    const c = clientFor(o)
                    const st = STATUS_BADGE[o.status] || STATUS_BADGE.new
                    const payLabel = payStatusFor(o)
                    const py = PAY_BADGE[payLabel]
                    const units = (o.order_items||[]).reduce((s,i)=>s+i.quantity,0)
                    return (
                      <div key={o.id} role="button" tabIndex={0} onClick={() => { setSel(o); setTab('Items'); setShowETA(false); setShowPayment(false); setShowUnits(false); setShowAddItem(false); setLinkBankForm({ bank_name: '', account_name: '', account_number: '', routing_number: '' }) }} onKeyDown={e => { if (e.key==='Enter'||e.key===' ') { e.preventDefault(); setSel(o) } }}
                        style={{ display: 'grid', gridTemplateColumns: cols, gap: 12, alignItems: 'center', padding: '14px 16px 15px', borderBottom: '1px solid #f1f2f5', cursor: 'pointer', background: dim ? '#fcfcfd' : '#ffffff', borderLeft: `4px solid ${st.edge}` }}>
                        <span>
                          <span className="lc-mono" style={{ display: 'block', fontSize: 13, fontWeight: 700, letterSpacing: '-.02em', color: dim ? '#8b909a' : '#16181d' }}>{o.order_number}</span>
                          <span style={{ display: 'block', paddingTop: 4, fontSize: 12.5, color: '#8b909a' }}>{fmt(o.submitted_at)}</span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                          {c?.business_name && !dim && <Avatar name={c.business_name} size={26} />}
                          <span style={{ minWidth: 0 }}>
                            <span style={{ display: 'block', fontSize: 15, fontWeight: 600, letterSpacing: '-.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: dim ? '#8b909a' : '#16181d' }}>{c?.business_name || 'Unknown client'}</span>
                            <span style={{ display: 'block', paddingTop: 4, fontSize: 12.5, color: '#8b909a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c?.contact_name || '—'}</span>
                          </span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                          {o.order_items?.length > 0 && <ItemThumb url={imageFor(o.order_items[0])} name={o.order_items[0].product_name} size={30} />}
                          <span style={{ minWidth: 0, fontSize: 14, color: dim ? '#a2a7b0' : '#47505e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.order_items?.length ? o.order_items[0].product_name + (o.order_items.length > 1 ? ` +${o.order_items.length - 1} more` : '') : 'No products added'}</span>
                        </span>
                        <span className="lc-mono" style={{ textAlign: 'right', fontSize: 14, fontWeight: 700, color: dim ? '#a2a7b0' : '#47505e' }}>{units || '—'}</span>
                        <span className="lc-mono" style={{ textAlign: 'right', fontSize: 15, fontWeight: 700, letterSpacing: '-.02em', color: dim ? '#a2a7b0' : '#16181d' }}>{o.total ? money(o.total) : '—'}</span>
                        <span><span style={{ display: 'inline-block', fontSize: 12.5, fontWeight: 700, padding: '4px 9px 5px', borderRadius: 5, background: py.bg, color: py.ink }}>{payLabel}</span></span>
                        <span>
                          <span style={{ display: 'inline-block', fontSize: 12.5, fontWeight: 700, padding: '4px 9px 5px', borderRadius: 5, background: st.bg, color: st.ink }}>{STATUS_LABEL[o.status]}</span>
                          {o.client_confirmed_at ? (
                            <span style={{ display: 'block', marginTop: 4, fontSize: 11, fontWeight: 700, color: '#166534' }}>✓ Client confirmed</span>
                          ) : o.confirm_token ? (
                            <span style={{ display: 'block', marginTop: 4, fontSize: 11, fontWeight: 700, color: '#8a5a00' }}>Awaiting client</span>
                          ) : null}
                        </span>
                        <span style={{ textAlign: 'center' }}><span style={{ display: 'inline-block', fontSize: 13, fontWeight: 700, padding: '7px 11px 8px', borderRadius: 7, background: '#eef0f4', color: '#47505e' }}>Open →</span></span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 16px 14px', background: '#fafbfc', borderTop: '1px solid #eceef2', fontSize: 13.5, color: '#6b7280' }}>
                <span>Showing {list.length} of {orders.length} orders · sorted by {sort.toLowerCase()}</span>
                <span>Cancelled orders are greyed out — they are not counted in revenue</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* DETAIL DRAWER */}
      {sel && (() => {
        const nx = NEXT_STATUS[sel.status] ? { label: NEXT_LABEL[sel.status], onClick: () => updateStatus(sel.id, NEXT_STATUS[sel.status]), bg: ACCENT, ink: '#ffffff' }
          : sel.status === 'cancelled' ? { label: 'Restore to new →', onClick: () => updateStatus(sel.id, 'new'), bg: '#eef0f4', ink: '#16181d' }
          : null
        const deliveryFee = deliveryFeeFrom(sel)
        const subtotal = sel.subtotal ?? (sel.order_items||[]).reduce((s,i)=>s+i.unit_price*i.quantity,0) - deliveryFee
        const totals = [
          { k: 'Products subtotal', v: money(subtotal), ink: '#16181d' },
          { k: 'Sales tax · resale exempt', v: '$0.00', ink: '#6b7280' },
          ...(deliveryFee > 0 ? [{ k: 'Delivery / freight fee', v: money(deliveryFee), ink: '#16181d' }] : []),
          ...(sel.status === 'cancelled' ? [{ k: 'Cancelled · voided', v: '− ' + money(sel.total), ink: '#991b1b' }] : []),
        ]
        const st = STATUS_BADGE[sel.status] || STATUS_BADGE.new
        const payLabel = payStatusFor(sel)
        const py = PAY_BADGE[payLabel]
        return (
          <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(22,24,29,.42)', display: 'flex', justifyContent: 'flex-end' }} onClick={() => setSel(null)}>
            <div data-scroll style={{ width: '100%', maxWidth: 560, height: '100%', overflowY: 'auto', background: '#ffffff', borderLeft: '1px solid #d9dce2' }} onClick={e => e.stopPropagation()}>

              <div style={{ position: 'sticky', top: 0, zIndex: 2, background: '#ffffff', borderBottom: '1px solid #e2e4e9', padding: '16px 20px 17px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
                  <span>
                    <span className="lc-mono" style={{ display: 'block', fontSize: 15, fontWeight: 700, letterSpacing: '-.02em' }}>{sel.order_number}</span>
                    <span style={{ display: 'block', paddingTop: 6, fontSize: 15, color: '#47505e' }}>{selClient?.business_name || 'Unknown client'} · {fmt(sel.submitted_at)}</span>
                  </span>
                  <button type="button" onClick={() => setSel(null)} aria-label="Close" style={{ flex: 'none', border: '1px solid #d9dce2', borderRadius: 8, background: '#ffffff', cursor: 'pointer', padding: '8px 12px 9px', fontSize: 14, fontWeight: 600, color: '#47505e' }}>Close ✕</button>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap', paddingTop: 13 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, padding: '5px 10px 6px', borderRadius: 6, background: st.bg, color: st.ink }}>{STATUS_LABEL[sel.status]}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, padding: '5px 10px 6px', borderRadius: 6, background: py.bg, color: py.ink }}>{payLabel}</span>
                  {sel.client_confirmed_at ? (
                    <span style={{ fontSize: 13, fontWeight: 700, padding: '5px 10px 6px', borderRadius: 6, background: '#dcfce7', color: '#166534' }}>✓ Client confirmed</span>
                  ) : sel.confirm_token ? (
                    <span style={{ fontSize: 13, fontWeight: 700, padding: '5px 10px 6px', borderRadius: 6, background: '#fde68a', color: '#7c4a03' }}>Awaiting client</span>
                  ) : null}
                  <span className="lc-mono" style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-.02em', marginLeft: 'auto' }}>{money(sel.total)}</span>
                </div>
              </div>

              <div style={{ padding: '16px 20px 0' }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280', paddingBottom: 9 }}>What happens next</div>
                <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                  {nx && <button type="button" onClick={nx.onClick} style={{ flex: '1 1 200px', textAlign: 'center', padding: '13px 15px 14px', borderRadius: 9, background: nx.bg, color: nx.ink, fontSize: 14.5, fontWeight: 700, border: 'none', cursor: 'pointer' }}>{nx.label}</button>}
                  <button type="button" onClick={() => printInvoice(sel)} style={{ flex: nx ? '0 1 150px' : '1 1 200px', textAlign: 'center', padding: '13px 15px 14px', borderRadius: 9, border: '1px solid #d9dce2', color: '#47505e', fontSize: 14.5, fontWeight: 700, background: '#ffffff', cursor: 'pointer' }}>↓ Invoice</button>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#8b909a', paddingTop: 13, paddingBottom: 7 }}>Shipping documents — ready whenever you need them, no re-typing</div>
                <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => printDeliveryNote(sel)} style={{ flex: '1 1 160px', textAlign: 'center', padding: '11px 13px 12px', borderRadius: 9, border: '1px solid #d9dce2', color: '#47505e', fontSize: 13.5, fontWeight: 700, background: '#ffffff', cursor: 'pointer' }}>↓ Delivery Note</button>
                  <button type="button" onClick={() => printPalletLabel(sel)} style={{ flex: '1 1 160px', textAlign: 'center', padding: '11px 13px 12px', borderRadius: 9, border: '1px solid #d9dce2', color: '#47505e', fontSize: 13.5, fontWeight: 700, background: '#ffffff', cursor: 'pointer' }}>↓ Pallet Label{(sel.shipment_pallets||1) > 1 ? ` (${sel.shipment_pallets})` : ''}</button>
                  <button type="button" onClick={() => printCreditCardAuth(sel)} style={{ flex: '1 1 160px', textAlign: 'center', padding: '11px 13px 12px', borderRadius: 9, border: '1px solid #d9dce2', color: '#47505e', fontSize: 13.5, fontWeight: 700, background: '#ffffff', cursor: 'pointer' }}>↓ CC Authorization</button>
                </div>
                {(() => {
                  const clientCredits = selClient ? credits.filter(c => c.client_id === selClient.id) : []
                  const appliedHere = clientCredits.filter(c => c.applied_order_id === sel.id)
                  const available = clientCredits.filter(c => !c.applied_order_id)
                  if (!clientCredits.length) return null
                  return (
                    <div style={{ marginTop: 13 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#8b909a', paddingBottom: 7 }}>Client credit</div>
                      {appliedHere.map(c => (
                        <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#f3faf5', border: '1px solid #cfe8d7', borderRadius: 9, padding: '10px 13px', marginBottom: 7 }}>
                          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#166534' }}>✓ {money(c.amount)} applied to this order</span>
                          <span style={{ fontSize: 12.5, color: '#47505e' }}>— {c.reason}</span>
                          <button type="button" onClick={() => unapplyCredit(c)} disabled={applyingCredit} style={{ marginLeft: 'auto', border: 'none', background: 'transparent', color: '#166534', fontSize: 12.5, fontWeight: 700, cursor: applyingCredit ? 'not-allowed' : 'pointer', textDecoration: 'underline' }}>Undo</button>
                        </div>
                      ))}
                      {available.map(c => (
                        <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#ffffff', border: '1px solid #d9dce2', borderRadius: 9, padding: '10px 13px', marginBottom: 7 }}>
                          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#16181d' }}>{money(c.amount)} available</span>
                          <span style={{ fontSize: 12.5, color: '#47505e' }}>— {c.reason}</span>
                          <button type="button" onClick={() => applyCreditToOrder(c, sel)} disabled={applyingCredit} style={{ marginLeft: 'auto', border: 'none', borderRadius: 7, background: ACCENT, color: '#fff', fontSize: 12.5, fontWeight: 700, padding: '6px 11px 7px', cursor: applyingCredit ? 'not-allowed' : 'pointer' }}>Apply to this order</button>
                        </div>
                      ))}
                    </div>
                  )
                })()}
                {sel.status !== 'cancelled' && sel.status !== 'completed' && (
                  <button type="button" onClick={() => updateStatus(sel.id, 'cancelled')} style={{ display: 'block', width: '100%', marginTop: 9, textAlign: 'center', padding: '11px 15px 12px', borderRadius: 9, border: '1px solid #f3c9c9', color: '#991b1b', fontSize: 14, fontWeight: 700, background: '#ffffff', cursor: 'pointer' }}>Cancel this order</button>
                )}
              </div>

              <div style={{ display: 'flex', gap: 4, padding: '18px 20px 0', borderBottom: '1px solid #e2e4e9' }}>
                {['Items','Client','Payment','Shipping','Confirm'].map(label => {
                  const on = tab === label
                  return <button key={label} type="button" onClick={() => setTab(label)} style={{ border: 0, borderBottom: `3px solid ${on ? ACCENT : 'transparent'}`, background: 'transparent', cursor: 'pointer', padding: '9px 12px 11px', fontSize: 14.5, fontWeight: on ? 700 : 500, color: on ? '#16181d' : '#6b7280' }}>{label}</button>
                })}
              </div>

              <div style={{ padding: '18px 20px 26px' }}>

                {tab === 'Items' && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 11, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, color: '#6b7280' }}>{sel.order_items?.length ? `${sel.order_items.length} product${sel.order_items.length!==1?'s':''} · ${sel.order_items.reduce((s,i)=>s+i.quantity,0)} units` : 'No products in this order'}</span>
                      <span style={{ display: 'flex', gap: 8 }}>
                        <button type="button" onClick={() => { setShowAddItem(!showAddItem); setShowUnits(false); setAddItemForm({productId:'',search:'',quantity:'1',unitPrice:''}) }} style={{ fontSize: 13, fontWeight: 700, color: '#166534', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '5px 10px', borderRadius: 6, cursor: 'pointer' }}>+ Add item</button>
                        {sel.order_items?.length > 0 && <button type="button" onClick={() => { setShowUnits(!showUnits); setShowAddItem(false); setUnitItems(sel.order_items.map(i=>({...i}))) }} style={{ fontSize: 13, fontWeight: 700, color: DEEP, background: 'transparent', border: 'none', cursor: 'pointer' }}>Edit items</button>}
                      </span>
                    </div>

                    {showAddItem && (
                      <div style={{ border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', marginBottom: 12, background: '#f7f9fc' }}>
                        <label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Product</label>
                        <input value={addItemForm.search} onChange={e=>setAddItemForm(f=>({...f,search:e.target.value,productId:''}))} placeholder="Search product name or SKU…" style={{...inp, marginBottom: 6}} />
                        {addItemForm.search && !addItemForm.productId && (
                          <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid #e2e4e9', borderRadius: 6, marginBottom: 8, background: '#fff' }}>
                            {products.filter(p => p.name?.toLowerCase().includes(addItemForm.search.toLowerCase()) || p.sku?.toLowerCase().includes(addItemForm.search.toLowerCase())).slice(0,20).map(p => (
                              <div key={p.id} onClick={() => setAddItemForm(f=>({...f,productId:p.id,search:p.name,unitPrice:String(p.price||0)}))} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', fontSize: 12.5, cursor: 'pointer', borderBottom: '1px solid #f1f2f5' }}>
                                <ItemThumb url={p.image_url} name={p.name} size={24} />
                                <span>{p.name} <span style={{ color: '#8b909a' }}>· {p.sku||'no sku'} · {money(p.price)}</span></span>
                              </div>
                            ))}
                          </div>
                        )}
                        {addItemForm.productId && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                            <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Quantity</label><input type="number" min="1" value={addItemForm.quantity} onChange={e=>setAddItemForm(f=>({...f,quantity:e.target.value}))} style={inp} /></div>
                            <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Unit price ($)</label><input type="number" step="0.01" value={addItemForm.unitPrice} onChange={e=>setAddItemForm(f=>({...f,unitPrice:e.target.value}))} style={inp} /></div>
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={addOrderItem} disabled={saving || !addItemForm.productId} style={{ flex: 1, padding: 9, background: !addItemForm.productId ? '#d9dce2' : ACCENT, color: '#fff', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 6, cursor: !addItemForm.productId ? 'not-allowed' : 'pointer' }}>{saving?'Saving…':'Add to order'}</button>
                          <button onClick={() => setShowAddItem(false)} style={{ padding: '9px 14px', background: 'transparent', color: '#6b7280', fontSize: 13, border: '1px solid #d9dce2', borderRadius: 6, cursor: 'pointer' }}>Cancel</button>
                        </div>
                      </div>
                    )}

                    {showUnits ? (
                      <div style={{ border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', marginBottom: 12, background: '#f7f9fc' }}>
                        {unitItems.map((it,i) => (
                          <div key={it.id} style={{ display: 'grid', gridTemplateColumns: '1fr 60px 90px 28px', gap: 8, alignItems: 'center', padding: '6px 0' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, fontSize: 12.5 }}><ItemThumb url={imageFor(it)} name={it.product_name} size={22} />{it.product_name}</span>
                            <input type="number" value={it.quantity} onChange={e => setUnitItems(prev => prev.map((x,xi)=>xi===i?{...x,quantity:e.target.value}:x))} style={{...inp, padding:'6px 7px', fontSize:12}} />
                            <input type="number" step="0.01" value={it.unit_price} onChange={e => setUnitItems(prev => prev.map((x,xi)=>xi===i?{...x,unit_price:e.target.value}:x))} style={{...inp, padding:'6px 7px', fontSize:12}} />
                            <button onClick={() => removeOrderItem(it.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 16 }}>×</button>
                          </div>
                        ))}
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', marginTop: 4, borderTop: '1px solid #e2e4e9' }}>
                          <span style={{ fontSize: 12, color: '#6b7280' }}>New total</span>
                          <span className="lc-mono" style={{ fontSize: 14, fontWeight: 700 }}>{money(unitItems.reduce((s,i)=>s+((parseFloat(i.unit_price)||0)*(parseInt(i.quantity)||1)),0))}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <button onClick={saveUnits} disabled={saving} style={{ flex: 1, padding: 9, background: ACCENT, color: '#fff', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer' }}>{saving?'Saving…':'Save'}</button>
                          <button onClick={() => setShowUnits(false)} style={{ padding: '9px 14px', background: 'transparent', color: '#6b7280', fontSize: 13, border: '1px solid #d9dce2', borderRadius: 6, cursor: 'pointer' }}>Cancel</button>
                        </div>
                      </div>
                    ) : sel.order_items?.length > 0 ? sel.order_items.map(li => (
                      <div key={li.id} style={{ border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', marginBottom: 9 }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                            <ItemThumb url={imageFor(li)} name={li.product_name} />
                            <span style={{ minWidth: 0 }}>
                              <span style={{ display: 'block', fontSize: 14.5, fontWeight: 600, lineHeight: 1.45, color: '#16181d' }}>{li.product_name}</span>
                              <span className="lc-mono" style={{ display: 'block', paddingTop: 5, fontSize: 12.5, color: '#6b7280' }}>{li.product_sku || '—'} · {li.quantity} units × {money(li.unit_price)}</span>
                            </span>
                          </span>
                          <span className="lc-mono" style={{ flex: 'none', fontSize: 15, fontWeight: 700, letterSpacing: '-.02em' }}>{money(li.unit_price * li.quantity)}</span>
                        </div>
                      </div>
                    )) : (
                      <div style={{ border: '1px dashed #f3c9c9', borderRadius: 10, background: '#fff6f6', padding: 16, textAlign: 'center' }}>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: '#991b1b' }}>This order has no products in it</div>
                        <div style={{ paddingTop: 6, fontSize: 13.5, color: '#6b7280' }}>{(sel.notes||'').includes('Items: ') ? <>Recovered from the order notes: <strong>{(sel.notes||'').split('Items: ')[1].split(' | ')[0]}</strong></> : 'It was created but never filled. Add items or cancel it.'}</div>
                      </div>
                    )}

                    <div style={{ marginTop: 12, borderTop: '1px solid #e2e4e9' }}>
                      {totals.map(t => (
                        <div key={t.k} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '10px 0 11px', borderBottom: '1px solid #f1f2f5' }}>
                          <span style={{ fontSize: 14, color: '#47505e' }}>{t.k}</span>
                          <span className="lc-mono" style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-.02em', color: t.ink }}>{t.v}</span>
                        </div>
                      ))}
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 11, padding: '13px 14px 14px', borderRadius: 10, background: '#16181d', color: '#ffffff' }}>
                        <span style={{ fontSize: 14.5, fontWeight: 700 }}>{sel.status === 'cancelled' ? 'Charged to client' : 'Order total'}</span>
                        <span className="lc-mono" style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-.03em' }}>{money(sel.status === 'cancelled' ? 0 : sel.total)}</span>
                      </div>
                    </div>

                    {sel.order_items?.length > 0 && (() => {
                      const known = sel.order_items.filter(i => costFor(i) != null)
                      const unknown = sel.order_items.filter(i => costFor(i) == null)
                      const totalCost = known.reduce((s, i) => s + costFor(i) * i.quantity, 0)
                      const profit = sel.total - totalCost
                      const marginPct = sel.total > 0 ? (profit / sel.total) * 100 : 0
                      return (
                        <div style={{ marginTop: 14, border: '1px solid #e2e4e9', borderRadius: 10, overflow: 'hidden' }}>
                          <div style={{ padding: '12px 14px 11px', background: '#f7f9fc', borderBottom: '1px solid #e2e4e9', fontSize: 13.5, fontWeight: 700 }}>Cost &amp; profit</div>
                          <div style={{ padding: '3px 14px' }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '10px 0 11px', borderBottom: '1px solid #f1f2f5' }}>
                              <span style={{ fontSize: 14, color: '#47505e' }}>What you pay the supplier</span>
                              <span className="lc-mono" style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-.02em' }}>{money(totalCost)}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '10px 0 11px', borderBottom: '1px solid #f1f2f5' }}>
                              <span style={{ fontSize: 14, color: '#47505e' }}>What the client pays</span>
                              <span className="lc-mono" style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-.02em' }}>{money(sel.total)}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: '11px 0 12px' }}>
                              <span style={{ fontSize: 14, fontWeight: 700, color: profit >= 0 ? '#166534' : '#991b1b' }}>{profit >= 0 ? 'Falls into your account' : 'Shortfall'}</span>
                              <span className="lc-mono" style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-.02em', color: profit >= 0 ? '#166534' : '#991b1b' }}>{money(profit)} <span style={{ fontSize: 12.5, fontWeight: 600, color: '#6b7280' }}>({marginPct.toFixed(1)}%)</span></span>
                            </div>
                          </div>
                          {unknown.length > 0 && (
                            <div style={{ padding: '9px 14px 10px', background: '#fffdf5', borderTop: '1px solid #f3e4bd', fontSize: 12.5, color: '#7c4a03' }}>Cost price missing for {unknown.length} item{unknown.length !== 1 ? 's' : ''} ({unknown.map(i => i.product_name).join(', ')}) — set it on the <Link href="/admin/products" style={{ color: '#7c4a03', fontWeight: 700, textDecoration: 'underline' }}>Products page</Link> for an accurate number. Shown profit excludes {unknown.length !== 1 ? 'these items' : 'this item'}.</div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                )}

                {tab === 'Client' && (
                  selClient ? (
                    <div>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, padding: 12, background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 10 }}>
                        <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#e8f0ff', border: `1.5px solid ${ACCENT}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: DEEP, flexShrink: 0 }}>{selClient.business_name?.[0] || '?'}</div>
                        <div><div style={{ fontSize: 14, fontWeight: 700 }}>{selClient.business_name}</div><div style={{ fontSize: 12.5, color: '#6b7280' }}>{selClient.contact_name}</div></div>
                        <Link href="/admin/clients" style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700, color: DEEP, background: '#e8f0ff', padding: '6px 11px', borderRadius: 6 }}>View profile →</Link>
                      </div>
                      {[
                        ['Contact', selClient.contact_name], ['Email', selClient.email], ['Phone', selClient.phone], ['Address', selClient.address],
                        ['Business type', selClient.business_type], ['Monthly volume', selClient.monthly_volume],
                        ['EIN', selClient.ein_number], ['Resale tax #', selClient.resale_tax_number],
                        ['Orders placed', `${clientOrders.length} order${clientOrders.length!==1?'s':''} · ${short(clientLifetime)} lifetime`],
                      ].filter(([,v]) => v).map(([k,v]) => (
                        <div key={k} style={{ display: 'grid', gridTemplateColumns: 'clamp(112px,30%,156px) minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '12px 0 13px', borderBottom: '1px solid #f1f2f5' }}>
                          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>{k}</span>
                          <span style={{ fontSize: 14.5, lineHeight: 1.5, color: '#16181d', wordBreak: 'break-word' }}>{v}</span>
                        </div>
                      ))}
                      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                        <a href={`tel:${selClient.phone}`} style={{ flex: 1, textAlign: 'center', padding: '11px', background: '#e8f0ff', border: `1px solid ${ACCENT}55`, borderRadius: 8, fontSize: 13.5, fontWeight: 700, color: DEEP }}>Call client</a>
                        <a href={`mailto:${selClient.email}`} style={{ flex: 1, textAlign: 'center', padding: '11px', background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 8, fontSize: 13.5, fontWeight: 700, color: '#47505e' }}>Email client</a>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ padding: '13px 14px', background: '#fff6f6', border: '1px solid #f3c9c9', borderRadius: 10, fontSize: 13.5, color: '#991b1b', marginBottom: 14 }}>Client not found in approved list</div>
                      {[
                        ['Business', (sel.notes||'').split('Business: ')[1]?.split(/[|\n]/)[0]?.trim()],
                        ['Email', (sel.notes||'').split('Email: ')[1]?.split(/[\s,|]/)[0]?.trim()],
                        ['Phone', (sel.notes||'').split('Phone: ')[1]?.split(/[|\n]/)[0]?.trim()],
                      ].filter(([,v]) => v).map(([k,v]) => (
                        <div key={k} style={{ display: 'grid', gridTemplateColumns: 'clamp(112px,30%,156px) minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '12px 0 13px', borderBottom: '1px solid #f1f2f5' }}>
                          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>{k}</span>
                          <span style={{ fontSize: 14.5, color: '#16181d', wordBreak: 'break-word' }}>{v}</span>
                        </div>
                      ))}
                      {selPayment?.payment_proof_url && <button onClick={() => openDoc(selPayment.payment_proof_url)} style={{ width: '100%', marginTop: 12, padding: 11, background: '#f0fdf4', color: '#166534', fontSize: 13.5, fontWeight: 700, border: '1px solid #bbf7d0', borderRadius: 8, cursor: 'pointer' }}>View payment proof</button>}
                    </div>
                  )
                )}

                {tab === 'Payment' && (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 16 }}>
                      {[['Order total', money(sel.total), '#16181d'], ['Paid', money(paid), '#166534'], ['Balance', money(balance), balance>0?'#991b1b':'#166534']].map(([l,v,c]) => (
                        <div key={l} style={{ padding: 10, background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 8, textAlign: 'center' }}>
                          <div style={{ fontSize: 10.5, color: '#6b7280', letterSpacing: '.06em', textTransform: 'uppercase', marginBottom: 4 }}>{l}</div>
                          <div className="lc-mono" style={{ fontSize: 15, fontWeight: 700, color: c }}>{v}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ height: 6, background: '#eceef2', borderRadius: 3, overflow: 'hidden', marginBottom: 16 }}>
                      <div style={{ height: '100%', width: `${sel.total ? Math.min(100,(paid/sel.total)*100) : 0}%`, background: '#16a34a' }} />
                    </div>
                    {[
                      { k: 'Status', v: payLabel }, { k: 'Method', v: selPayment ? PAYMENT_METHODS.find(m=>m.value===selPayment.payment_method)?.label || selPayment.payment_method : '—' },
                      { k: 'Terms', v: 'Net 15' }, { k: 'Order reference', v: sel.order_number },
                    ].map(p => (
                      <div key={p.k} style={{ display: 'grid', gridTemplateColumns: 'clamp(112px,30%,156px) minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '10px 0 11px', borderBottom: '1px solid #f1f2f5' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>{p.k}</span>
                        <span style={{ fontSize: 14.5, color: '#16181d' }}>{p.v}</span>
                      </div>
                    ))}
                    {payLabel === 'Proof sent' && (
                      <div style={{ marginTop: 14, padding: '13px 14px 14px', borderRadius: 10, background: '#f7f9fc', borderLeft: `4px solid ${ACCENT}`, fontSize: 14, lineHeight: 1.55, color: '#47505e' }}>
                        The client uploaded a payment confirmation. Check it against your bank, then confirm it below.
                        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                          {selPayment?.payment_proof_url && <button onClick={() => openDoc(selPayment.payment_proof_url)} style={{ flex: 1, padding: 10, background: '#ffffff', color: '#47505e', fontSize: 13.5, fontWeight: 700, border: '1px solid #d9dce2', borderRadius: 8, cursor: 'pointer' }}>View proof</button>}
                          <button onClick={() => confirmPayment(selPayment)} disabled={saving} style={{ flex: 1, padding: 10, background: '#16a34a', color: '#ffffff', fontSize: 13.5, fontWeight: 700, border: 'none', borderRadius: 8, cursor: saving ? 'not-allowed' : 'pointer' }}>{saving ? 'Confirming…' : '✓ Confirm payment'}</button>
                        </div>
                      </div>
                    )}

                    {sel.payment_notes && (
                      <div style={{ marginTop: 16, padding: '10px 12px', background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 8 }}>
                        <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6, fontWeight: 700 }}>Payment log</div>
                        {sel.payment_notes.split('\n').filter(Boolean).map((line,i) => <div key={i} style={{ fontSize: 12.5, color: '#47505e', padding: '4px 0', borderTop: i>0 ? '1px solid #eceef2' : 'none' }}>{line}</div>)}
                      </div>
                    )}

                    <button onClick={() => setShowPayment(!showPayment)} style={{ width: '100%', marginTop: 14, padding: 11, background: '#e8f0ff', color: DEEP, fontSize: 13.5, fontWeight: 700, border: `1px solid ${ACCENT}40`, borderRadius: 8, cursor: 'pointer' }}>+ Record payment</button>
                    {showPayment && (
                      <div style={{ marginTop: 10, border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', background: '#f7f9fc' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                          <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Amount ($)</label><input type="number" value={payForm.amount} onChange={e=>setPayForm(p=>({...p,amount:e.target.value}))} placeholder="0.00" style={inp} /></div>
                          <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Method / notes</label><input value={payForm.notes} onChange={e=>setPayForm(p=>({...p,notes:e.target.value}))} placeholder="Wire, ACH…" style={inp} /></div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={savePayment} disabled={saving} style={{ flex: 1, padding: 9, background: ACCENT, color: '#fff', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer' }}>{saving?'Saving…':'Record'}</button>
                          <button onClick={() => setShowPayment(false)} style={{ padding: '9px 14px', background: 'transparent', color: '#6b7280', fontSize: 13, border: '1px solid #d9dce2', borderRadius: 6, cursor: 'pointer' }}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'Shipping' && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>ETA — Estimated arrival</span>
                      <button onClick={() => { setShowETA(!showETA); setEtaForm({eta:sel.eta||'',eta_notes:sel.eta_notes||''}) }} style={{ fontSize: 13, fontWeight: 700, color: DEEP, background: '#e8f0ff', border: `1px solid ${ACCENT}40`, padding: '5px 10px', borderRadius: 6, cursor: 'pointer' }}>{sel.eta ? 'Edit' : '+ Set ETA'}</button>
                    </div>
                    {sel.eta && !showETA && (
                      <div style={{ padding: 12, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, marginBottom: 16 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, color: '#166534' }}>{new Date(sel.eta+'T00:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}</div>
                        {sel.eta_notes && <div style={{ fontSize: 12.5, color: '#47505e', marginTop: 2 }}>{sel.eta_notes}</div>}
                      </div>
                    )}
                    {showETA && (
                      <div style={{ border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', marginBottom: 16, background: '#f7f9fc' }}>
                        <div style={{ marginBottom: 8 }}><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Arrival date</label><input type="date" value={etaForm.eta} onChange={e=>setEtaForm(f=>({...f,eta:e.target.value}))} style={inp} /></div>
                        <div style={{ marginBottom: 8 }}><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Notes (optional)</label><input value={etaForm.eta_notes} onChange={e=>setEtaForm(f=>({...f,eta_notes:e.target.value}))} placeholder="e.g. Arriving by truck" style={inp} /></div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={saveETA} disabled={saving} style={{ flex: 1, padding: 9, background: ACCENT, color: '#fff', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer' }}>{saving?'Saving…':'Save ETA'}</button>
                          <button onClick={() => setShowETA(false)} style={{ padding: '9px 14px', background: 'transparent', color: '#6b7280', fontSize: 13, border: '1px solid #d9dce2', borderRadius: 6, cursor: 'pointer' }}>Cancel</button>
                        </div>
                      </div>
                    )}
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280', marginBottom: 8 }}>Shipment details</div>
                    {[['Weight', sel.shipment_weight], ['Dimensions', sel.shipment_dimensions], ['Pallets', sel.shipment_pallets ? sel.shipment_pallets+' pallet(s)' : null], ['Notes', sel.shipment_notes], ['Origin', '6315 NW 99th Ave, Doral, FL 33178']].filter(([,v]) => v).map(([k,v]) => (
                      <div key={k} style={{ display: 'grid', gridTemplateColumns: 'clamp(112px,30%,156px) minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '12px 0 13px', borderBottom: '1px solid #f1f2f5' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>{k}</span>
                        <span style={{ fontSize: 14.5, color: '#16181d', wordBreak: 'break-word' }}>{v}</span>
                      </div>
                    ))}
                    {sel.labels_url && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                        <button onClick={() => openDoc(sel.labels_url)} style={{ flex: 1, padding: 11, background: '#e8f0ff', color: DEEP, fontSize: 13.5, fontWeight: 700, border: `1px solid ${ACCENT}40`, borderRadius: 8, cursor: 'pointer' }}>Labels</button>
                      </div>
                    )}

                    <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e4e9' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280', marginBottom: 4 }}>Proof of delivery</div>
                      <div style={{ fontSize: 12.5, color: '#8b909a', marginBottom: 10 }}>Signed BOL or delivery invoice confirming the merchandise shipped and was received — PDF or a photo.</div>
                      {sel.bol_url && (
                        <button onClick={() => openDoc(sel.bol_url)} style={{ width: '100%', marginBottom: 8, padding: 11, background: '#f0fdf4', color: '#166534', fontSize: 13.5, fontWeight: 700, border: '1px solid #bbf7d0', borderRadius: 8, cursor: 'pointer' }}>✓ View proof of delivery</button>
                      )}
                      <label style={{ display: 'block', width: '100%', boxSizing: 'border-box', padding: 11, textAlign: 'center', background: uploadingBol ? '#f1f2f5' : '#f7f9fc', color: '#47505e', fontSize: 13.5, fontWeight: 700, border: '1px dashed #d9dce2', borderRadius: 8, cursor: uploadingBol ? 'not-allowed' : 'pointer' }}>
                        {uploadingBol ? 'Uploading…' : sel.bol_url ? '↻ Replace — upload new PDF or take a photo' : '+ Upload BOL / take a photo'}
                        <input type="file" accept="application/pdf,image/*" capture="environment" disabled={uploadingBol} onChange={e => uploadBol(e.target.files[0])} style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
                      </label>
                    </div>
                  </div>
                )}

                {tab === 'Confirm' && (() => {
                  const confirmUrl = sel.confirm_token ? `https://www.levamcorp.com/confirm-order?token=${sel.confirm_token}` : null
                  const phoneDigits = (selClient?.phone || '').replace(/\D/g, '')
                  const waMessage = `Hi${selClient?.contact_name ? ' ' + selClient.contact_name : ''}! Please confirm a couple final details for order #${sel.order_number} so we can get it moving: ${confirmUrl}`
                  const waHref = confirmUrl && phoneDigits ? `https://wa.me/${phoneDigits.length === 10 ? '1' + phoneDigits : phoneDigits}?text=${encodeURIComponent(waMessage)}` : null
                  return (
                    <div>
                      {sel.client_confirmed_at ? (
                        <div>
                          <div style={{ padding: '13px 14px 14px', borderRadius: 10, background: '#f0fdf4', border: '1px solid #bbf7d0', marginBottom: 16 }}>
                            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#166534' }}>✓ Client confirmed on {fmt(sel.client_confirmed_at)}</div>
                            <div style={{ paddingTop: 4, fontSize: 13, color: '#47505e' }}>They accepted this order is final sale and non-refundable.</div>
                          </div>
                          {[
                            ['Payment method', PAYMENT_METHODS.find(m => m.value === sel.confirmed_payment_method)?.label || sel.confirmed_payment_method],
                            ['Fulfillment', sel.confirmed_fulfillment === 'pickup' ? 'Pickup — Doral, FL' : sel.confirmed_fulfillment === 'shipping' ? 'Shipping' : '—'],
                            ...(sel.confirmed_address ? [['Ship to', sel.confirmed_address]] : []),
                            ...(sel.confirmed_phone ? [['Phone', sel.confirmed_phone]] : []),
                            ...(sel.confirm_bank_name ? [['Sent payment to', `${sel.confirm_bank_name} · ${sel.confirm_bank_account_number}`]] : []),
                          ].map(([k, v]) => (
                            <div key={k} style={{ display: 'grid', gridTemplateColumns: 'clamp(112px,30%,156px) minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '12px 0 13px', borderBottom: '1px solid #f1f2f5' }}>
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: '#6b7280' }}>{k}</span>
                              <span style={{ fontSize: 14.5, color: '#16181d', wordBreak: 'break-word' }}>{v}</span>
                            </div>
                          ))}
                          <button onClick={() => printInvoice(sel)} style={{ marginTop: 14, width: '100%', padding: 11, background: '#f7f9fc', color: '#47505e', fontSize: 13.5, fontWeight: 700, border: '1px solid #d9dce2', borderRadius: 8, cursor: 'pointer' }}>↓ Print / download payment instructions</button>
                        </div>
                      ) : sel.confirm_token ? (
                        <div>
                          <div style={{ padding: '13px 14px 14px', borderRadius: 10, background: '#fffbf2', border: '1px solid #f3d9a4', marginBottom: 16 }}>
                            <div style={{ fontSize: 14.5, fontWeight: 700, color: '#8a5a00' }}>Waiting on the client</div>
                            <div style={{ paddingTop: 4, fontSize: 13, color: '#47505e' }}>Link generated {fmt(sel.confirm_sent_at)}. They haven't confirmed yet. Sent to pay into: <strong>{sel.confirm_bank_name} · {sel.confirm_bank_account_number}</strong></div>
                          </div>
                          <div style={{ padding: '10px 12px', background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 8, fontSize: 12.5, fontFamily: 'monospace', wordBreak: 'break-all', color: '#47505e', marginBottom: 12 }}>{confirmUrl}</div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button onClick={() => { navigator.clipboard.writeText(confirmUrl); alert('Link copied.') }} style={{ flex: '1 1 140px', padding: 11, background: '#f7f9fc', color: '#47505e', fontSize: 13.5, fontWeight: 700, border: '1px solid #d9dce2', borderRadius: 8, cursor: 'pointer' }}>Copy link</button>
                            <a href={waHref || undefined} target="_blank" rel="noopener noreferrer" style={{ flex: '1 1 140px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 11, background: waHref ? '#16a34a' : '#c9ced6', color: '#ffffff', fontSize: 13.5, fontWeight: 700, borderRadius: 8, pointerEvents: waHref ? 'auto' : 'none' }}>Send on WhatsApp</a>
                            <button onClick={sendConfirmLinkEmail} disabled={sendingConfirmEmail} style={{ flex: '1 1 140px', padding: 11, background: sendingConfirmEmail ? '#8b909a' : '#16181d', color: '#ffffff', fontSize: 13.5, fontWeight: 700, border: 'none', borderRadius: 8, cursor: sendingConfirmEmail ? 'not-allowed' : 'pointer' }}>{sendingConfirmEmail ? 'Sending…' : 'Send by email'}</button>
                          </div>
                          {!waHref && <div style={{ paddingTop: 10, fontSize: 12.5, color: '#8b909a' }}>WhatsApp needs a phone on file for this client — email works right now.</div>}
                          <button onClick={() => printInvoice(sel)} style={{ marginTop: 14, width: '100%', padding: 11, background: '#f7f9fc', color: '#47505e', fontSize: 13.5, fontWeight: 700, border: '1px solid #d9dce2', borderRadius: 8, cursor: 'pointer' }}>↓ Print / download payment instructions</button>
                          <button onClick={() => setSel(prev => ({ ...prev, confirm_token: null }))} style={{ marginTop: 10, padding: 0, background: 'none', border: 'none', color: DEEP, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Generate a new link</button>
                        </div>
                      ) : (
                        <div>
                          <div style={{ fontSize: 14, color: '#47505e', lineHeight: 1.6, marginBottom: 16 }}>
                            Generate a link so the client can confirm how they'll pay, how they want the order delivered, and accept that it's final sale — before it ships.
                          </div>

                          <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 6, fontWeight: 700 }}>Send payment to</div>
                          <div style={{ border: '1px solid #e2e4e9', borderRadius: 10, padding: '13px 14px 14px', marginBottom: 16, background: '#f7f9fc' }}>
                            <input value={linkBankForm.bank_name} onChange={e => setLinkBankForm(f => ({ ...f, bank_name: e.target.value }))} placeholder="Bank name" style={{ ...inp, marginBottom: 6 }} />
                            <input value={linkBankForm.account_name} onChange={e => setLinkBankForm(f => ({ ...f, account_name: e.target.value }))} placeholder="Account name" style={{ ...inp, marginBottom: 6 }} />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                              <input value={linkBankForm.account_number} onChange={e => setLinkBankForm(f => ({ ...f, account_number: e.target.value }))} placeholder="Account #" style={inp} />
                              <input value={linkBankForm.routing_number} onChange={e => setLinkBankForm(f => ({ ...f, routing_number: e.target.value }))} placeholder="Wire routing # (optional)" style={inp} />
                            </div>
                          </div>

                          <button onClick={generateConfirmLink} disabled={saving} style={{ width: '100%', padding: 13, background: saving ? '#8b909a' : ACCENT, color: '#fff', fontSize: 14, fontWeight: 700, border: 'none', borderRadius: 8, cursor: saving ? 'not-allowed' : 'pointer' }}>{saving ? 'Generating…' : '+ Generate confirmation link'}</button>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>
          </div>
        )
      })()}

      {/* NEW ORDER MODAL — admin enters a WhatsApp/off-portal deal for an existing client */}
      {showNewOrder && (() => {
        const noClient = clients.find(c => c.id === noClientId)
        const noSubtotal = noItems.reduce((s,i) => s + i.unit_price * i.quantity, 0)
        const noDeliveryFeeNum = parseFloat(noDeliveryFee) || 0
        const noTotal = noSubtotal + noDeliveryFeeNum
        const clientMatches = noClientSearch
          ? clients.filter(c => c.business_name?.toLowerCase().includes(noClientSearch.toLowerCase()) || c.contact_name?.toLowerCase().includes(noClientSearch.toLowerCase()) || c.email?.toLowerCase().includes(noClientSearch.toLowerCase())).slice(0,20)
          : []
        const productMatches = noItemForm.search
          ? products.filter(p => p.name?.toLowerCase().includes(noItemForm.search.toLowerCase()) || p.sku?.toLowerCase().includes(noItemForm.search.toLowerCase())).slice(0,20)
          : []
        return (
          <div onClick={() => setShowNewOrder(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(22,24,29,.42)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '2rem' }}>
            <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, width: 520, maxWidth: '100%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}>
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e4e9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <div><div style={{ fontSize: 16, fontWeight: 700 }}>New order</div><div style={{ fontSize: 12.5, color: '#6b7280', marginTop: 2 }}>For a deal closed off-portal — e.g. over WhatsApp</div></div>
                <button onClick={() => setShowNewOrder(false)} style={{ background: '#eef0f4', border: 'none', color: '#47505e', cursor: 'pointer', width: 30, height: 30, borderRadius: '50%', fontSize: 15 }}>×</button>
              </div>
              <div style={{ overflowY: 'auto', flex: 1, padding: '1.25rem 1.5rem' }}>
                <label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 6, fontWeight: 700 }}>Client</label>
                {noClient ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: '#e8f0ff', border: `1px solid ${ACCENT}40`, borderRadius: 8, marginBottom: 16 }}>
                    <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: DEEP, flexShrink: 0 }}>{noClient.business_name?.[0] || '?'}</div>
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 13, fontWeight: 700 }}>{noClient.business_name}</div><div style={{ fontSize: 12, color: '#6b7280' }}>{noClient.contact_name} · {noClient.email}</div></div>
                    <button onClick={() => { setNoClientId(null); setNoClientSearch('') }} style={{ fontSize: 12, color: '#6b7280', background: 'none', border: '1px solid #d9dce2', padding: '5px 10px', borderRadius: 6, cursor: 'pointer' }}>Change</button>
                  </div>
                ) : (
                  <div style={{ marginBottom: 16 }}>
                    <input value={noClientSearch} onChange={e=>setNoClientSearch(e.target.value)} placeholder="Search by business, contact, or email…" style={inp} />
                    {noClientSearch && (
                      <div style={{ maxHeight: 180, overflowY: 'auto', border: '1px solid #e2e4e9', borderRadius: 8, marginTop: 6, background: '#fff' }}>
                        {clientMatches.map(c => <div key={c.id} onClick={() => { setNoClientId(c.id); setNoClientSearch('') }} style={{ padding: '8px 10px', fontSize: 12.5, cursor: 'pointer', borderBottom: '1px solid #f1f2f5' }}><strong>{c.business_name}</strong> <span style={{ color: '#8b909a' }}>· {c.contact_name} · {c.email}</span></div>)}
                        {clientMatches.length === 0 && <div style={{ padding: '8px 10px', fontSize: 12.5, color: '#8b909a' }}>No matching registered clients</div>}
                      </div>
                    )}
                  </div>
                )}

                <label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 6, fontWeight: 700 }}>Items</label>
                {noItems.map((item,i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f1f2f5' }}>
                    <div><div style={{ fontSize: 12.5, fontWeight: 600 }}>{item.product_name}</div><div style={{ fontSize: 11, color: '#8b909a' }}>{item.quantity} units × {money(item.unit_price)}</div></div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ fontSize: 13, fontWeight: 700 }}>{money(item.unit_price*item.quantity)}</div><button onClick={() => removeNewOrderItem(i)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 16 }}>×</button></div>
                  </div>
                ))}
                <div style={{ background: '#f7f9fc', border: '1px solid #e2e4e9', borderRadius: 8, padding: '0.875rem', marginTop: noItems.length ? 10 : 6 }}>
                  <input value={noItemForm.search} onChange={e=>setNoItemForm(f=>({...f,search:e.target.value,productId:''}))} placeholder="Search product name or SKU…" style={{...inp, marginBottom: noItemForm.search && !noItemForm.productId ? 6 : 0}} />
                  {noItemForm.search && !noItemForm.productId && (
                    <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid #e2e4e9', borderRadius: 6, marginBottom: 8, background: '#fff' }}>
                      {productMatches.map(p => <div key={p.id} onClick={() => setNoItemForm(f=>({...f,productId:p.id,search:p.name,unitPrice:String(p.price||0)}))} style={{ padding: '7px 10px', fontSize: 12.5, cursor: 'pointer', borderBottom: '1px solid #f1f2f5' }}>{p.name} <span style={{ color: '#8b909a' }}>· {p.sku||'no sku'} · {money(p.price)}</span></div>)}
                      {productMatches.length === 0 && <div style={{ padding: '7px 10px', fontSize: 12.5, color: '#8b909a' }}>No matching products</div>}
                    </div>
                  )}
                  {noItemForm.productId && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, marginBottom: 8 }}>
                      <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Quantity</label><input type="number" min="1" value={noItemForm.quantity} onChange={e=>setNoItemForm(f=>({...f,quantity:e.target.value}))} style={inp} /></div>
                      <div><label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginBottom: 4 }}>Unit price ($)</label><input type="number" step="0.01" value={noItemForm.unitPrice} onChange={e=>setNoItemForm(f=>({...f,unitPrice:e.target.value}))} style={inp} /></div>
                    </div>
                  )}
                  <button onClick={addNewOrderItem} disabled={!noItemForm.productId} style={{ width: '100%', padding: 9, background: !noItemForm.productId ? '#d9dce2' : ACCENT, color: '#fff', fontSize: 13, fontWeight: 700, border: 'none', borderRadius: 6, cursor: !noItemForm.productId ? 'not-allowed' : 'pointer' }}>+ Add to order</button>
                </div>

                <label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginTop: 16, marginBottom: 6, fontWeight: 700 }}>Delivery / freight fee (optional)</label>
                <input type="number" step="0.01" min="0" value={noDeliveryFee} onChange={e=>setNoDeliveryFee(e.target.value)} placeholder="0.00" style={inp} />

                <label style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '.06em', display: 'block', marginTop: 16, marginBottom: 6, fontWeight: 700 }}>Payment method (optional)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
                  {PAYMENT_METHODS.map(m => (
                    <button key={m.value} onClick={() => setNoPaymentMethod(prev => prev===m.value?'':m.value)} style={{ padding: '8px 4px', fontSize: 11, fontWeight: 700, border: `1px solid ${noPaymentMethod===m.value?ACCENT:'#d9dce2'}`, background: noPaymentMethod===m.value?'#e8f0ff':'transparent', color: noPaymentMethod===m.value?DEEP:'#47505e', borderRadius: 6, cursor: 'pointer', textAlign: 'center' }}>{m.label}</button>
                  ))}
                </div>
                {noPaymentMethod && <div style={{ fontSize: 11.5, color: '#8b909a', marginTop: 6 }}>A payment request will be logged for the admin to track and mark paid.</div>}

                {noItems.length > 0 && (
                  <div style={{ marginTop: 16, padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#47505e', marginBottom: 4 }}><span>Items subtotal</span><span>{money(noSubtotal)}</span></div>
                    {noDeliveryFeeNum > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#47505e', marginBottom: 4 }}><span>Delivery / freight</span><span>{money(noDeliveryFeeNum)}</span></div>}
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid #d9dce2' }}><span style={{ fontSize: 13, fontWeight: 600 }}>Order total</span><span style={{ fontSize: 20, fontWeight: 700, color: '#166534' }}>{money(noTotal)}</span></div>
                  </div>
                )}

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, fontSize: 13, color: '#47505e', cursor: 'pointer' }}>
                  <input type="checkbox" checked={noNotify} onChange={e=>setNoNotify(e.target.checked)} />
                  Email an order confirmation to the client
                </label>
              </div>
              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e4e9', display: 'flex', gap: 8, flexShrink: 0 }}>
                <button onClick={createOrder} disabled={creatingOrder || !noClient || !noItems.length} style={{ flex: 1, padding: 12, background: (!noClient||!noItems.length) ? '#d9dce2' : ACCENT, color: '#fff', fontSize: 14, fontWeight: 700, border: 'none', cursor: (!noClient||!noItems.length) ? 'not-allowed' : 'pointer', borderRadius: 8 }}>{creatingOrder ? 'Creating…' : 'Create order'}</button>
                <button onClick={() => setShowNewOrder(false)} style={{ padding: '12px 16px', background: 'transparent', color: '#6b7280', fontSize: 14, border: '1px solid #d9dce2', cursor: 'pointer', borderRadius: 8 }}>Cancel</button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
