import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as api from './api';
import { describeError, tokenStore, AUTH_EXPIRED_EVENT } from './api';
import { fmt, formatInvoiceDate, newRequestId } from './utils/format';
import AdminLoginModal from './components/AdminLoginModal';
import ProductEditModal from './components/ProductEditModal';
import AdminOrdersPanel from './components/AdminOrdersPanel';
import BalajiLogo from './components/BalajiLogo';
import { FullScreenLoader, ProductGridSkeleton, TopProgressBar } from './components/StoreLoader';
import {
  Search,
  ShoppingCart,
  Phone,
  MapPin,
  Clock,
  ShieldCheck,
  Truck,
  Wrench,
  Zap,
  CheckCircle2,
  X,
  Plus,
  Minus,
  Trash2,
  Printer,
  MessageCircle,
  Calculator,
  SlidersHorizontal,
  ArrowUpDown,
  Package,
  Award,
  Sparkles,
  FileText,
  QrCode,
  Heart,
  Layers,
  ChevronRight,
  Settings,
  Info,
  ExternalLink,
  Check,
  AlertTriangle,
  Building2,
  UserCheck,
  Copy,
  RefreshCw,
  Mail,
  Navigation,
  Star
} from 'lucide-react';



const STORE_WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '919442190934';

const ELECTRICIAN_SERVICES = [
  {
    id: 'srv-1',
    title: 'Ceiling Fan & Appliance Installation',
    rate: 250,
    unit: 'per unit',
    desc: 'Safe mounting, capacitor check, regulator wiring, and speed testing for fans, geysers, and lights.',
    badge: '30 Min Arrival'
  },
  {
    id: 'srv-2',
    title: 'Short Circuit & MCB Trip Troubleshooting',
    rate: 350,
    unit: 'per visit',
    desc: 'Insulation testing, neutral fault isolation, burnt phase wire replacement, and DB board load balancing.',
    badge: 'Emergency Support'
  },
  {
    id: 'srv-3',
    title: 'C.R.I. Pump & Starter Box Wiring',
    rate: 450,
    unit: 'per setup',
    desc: 'Agricultural borewell submersible / domestic monoblock starter connection, relay calibration & earthing.',
    badge: 'Pump Specialist'
  },
  {
    id: 'srv-4',
    title: 'Complete House Rewiring & Slab Conduit Survey',
    rate: 0,
    unit: 'Free Estimate',
    desc: 'On-site measurement for new house construction, Finolex pipe layout, and complete material BOQ.',
    badge: 'Free Site Visit'
  }
];

// Fluid full-width container class for all screen sizes (Mobile, Laptop, Full HD & 4K TV)
const CONTAINER_CLASS = 'w-full px-4 sm:px-6';

export default function App() {
  // --- STORE OPEN / CLOSED STATUS (decided by the server in IST) ---
  const [storeStatus, setStoreStatus] = useState(null);
  const isStoreOpen = storeStatus ? storeStatus.isOpen : false;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const status = await api.getStoreStatus();
        if (alive) setStoreStatus(status);
      } catch {
        /* keep the last known status; the next poll will retry */
      }
    };
    load();
    const timerId = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(timerId);
    };
  }, []);

  // --- PERSISTENT REACT STATES ---
  const [products, setProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [initialBooting, setInitialBooting] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [catalogReload, setCatalogReload] = useState(0);
  const hasLoadedCatalogRef = useRef(false);
  const [categoryNames, setCategoryNames] = useState([]);
  const [brandNames, setBrandNames] = useState([]);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('balaji_react_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('balaji_react_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // --- UI & FILTER STATES ---
  const [activeMode, setActiveMode] = useState('customer'); // 'customer' | 'admin'
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxPrice, setMaxPrice] = useState(12000);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('popular');

  // --- INTERACTIVE DRAWERS & MODALS ---
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLoadCalcOpen, setIsLoadCalcOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [compareList, setCompareList] = useState([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isZoomedQrOpen, setIsZoomedQrOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);
  const [myOrdersData, setMyOrdersData] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [recentOrders, setRecentOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('balaji_recent_orders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // --- COUPON & CHECKOUT STATES ---
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [placeErrorCode, setPlaceErrorCode] = useState('');
  const [deepLinkError, setDeepLinkError] = useState('');
  const [upiRefInput, setUpiRefInput] = useState('');
  const [reportingPayment, setReportingPayment] = useState(false);
  const [showQrOverride, setShowQrOverride] = useState(false);
  const requestIdRef = useRef(null);
  const [buyerDetails, setBuyerDetails] = useState({
    name: '',
    phone: '',
    address: '',
    gstin: '',
    fulfillment: 'Same-Day Site Delivery (Kalangani / Namakkal)',
    paymentMethod: 'UPI',
    whatsappOptIn: true,
    whatsappPhone: ''
  });

  // --- ELECTRICIAN BOOKING STATE ---
  const [selectedService, setSelectedService] = useState(ELECTRICIAN_SERVICES[0]);
  const [serviceUnits, setServiceUnits] = useState(1);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingConfirmed, setBookingConfirmed] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    name: '',
    phone: '',
    address: '',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    slot: 'Morning (09:00 AM - 01:00 PM)',
    notes: ''
  });

  // --- SMART ELECTRICAL LOAD CALCULATOR STATE ---
  const [appliances, setAppliances] = useState({
    fans: 3,
    ledLights: 6,
    tvFridge: 1,
    ac15Ton: 1,
    geyser2kW: 0,
    criPump1HP: 0
  });

  // --- ADMIN NEW PRODUCT FORM ---
  const [newSku, setNewSku] = useState({
    name: '',
    brand: 'Finolex Cables',
    category: 'House Wiring & Cables',
    price: '',
    mrp: '',
    stock: 25,
    specs: ''
  });

  // --- ADMIN SESSION & INVENTORY (server data; JWT kept by the API layer) ---
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [adminProducts, setAdminProducts] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingSku, setSavingSku] = useState(false);

  // --- TOAST NOTIFICATIONS ---
  const [toasts, setToasts] = useState([]);
  const addToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  // --- SYNC LOCALSTORAGE (cart & wishlist only; the catalogue lives on the server) ---
  useEffect(() => {
    localStorage.setItem('balaji_react_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('balaji_react_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    localStorage.setItem('balaji_recent_orders', JSON.stringify(recentOrders));
  }, [recentOrders]);

  // --- DEEP LINK (?order=<id>&t=<token>) TO TRACK / PAY / CANCEL ORDER ---
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get('order');
    const tokenParam = params.get('t');
    if (!orderIdParam || !tokenParam) return;

    let cancelled = false;
    (async () => {
      try {
        const order = await api.getOrder(orderIdParam, tokenParam);
        if (cancelled || !order) return;
        const publicToken = order.publicToken || tokenParam;
        setRecentOrders((prev) => {
          const filtered = prev.filter((o) => o.id !== order.id);
          return [
            { id: order.id, orderRef: order.orderRef, publicToken, createdAt: order.createdAt },
            ...filtered
          ].slice(0, 10);
        });
        handleResumeOrder(order);
      } catch (err) {
        if (cancelled) return;
        if (err?.status === 404) {
          setDeepLinkError('This link is no longer valid');
        } else {
          setDeepLinkError(describeError(err));
        }
      } finally {
        window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // --- KEYBOARD SHORTCUT CTRL+K ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsSearchModalOpen(false);
        setQuickViewProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- CATALOGUE FROM THE API (filtering, search and sorting are done by the server) ---
  const filteredProducts = products;

  useEffect(() => {
    const controller = new AbortController();
    const delay = hasLoadedCatalogRef.current ? 250 : 0;
    const timer = setTimeout(async () => {
      setCatalogLoading(true);
      setCatalogError('');
      try {
        const list = await api.getProducts(
          {
            category: selectedCategory === 'All Categories' ? undefined : selectedCategory,
            brand: selectedBrand === 'All' ? undefined : selectedBrand,
            q: searchQuery.trim() || undefined,
            maxPrice,
            inStockOnly: inStockOnly || undefined,
            sort: sortBy
          },
          controller.signal
        );
        setProducts(list);
      } catch (err) {
        if (controller.signal.aborted) return;
        setCatalogError(describeError(err));
      } finally {
        if (!controller.signal.aborted) {
          hasLoadedCatalogRef.current = true;
          setCatalogLoading(false);
          setInitialBooting(false);
        }
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedCategory, selectedBrand, searchQuery, maxPrice, inStockOnly, sortBy, catalogReload]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api.getCategories(controller.signal), api.getBrands(controller.signal)])
      .then(([cats, brands]) => {
        setCategoryNames(cats);
        setBrandNames(brands);
      })
      .catch(() => {
        /* the catalogue effect above already reports connectivity problems */
      });
    return () => controller.abort();
  }, [catalogReload]);

  // --- CART OPERATIONS ---
  const addToCart = (product, qty = 1) => {
    if (product.stock <= 0) {
      addToast('Item is currently out of stock', 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.qty + qty);
        return prev.map((item) =>
          item.id === product.id ? { ...item, qty: nextQty } : item
        );
      }
      return [...prev, { ...product, qty }];
    });
    addToast(`Added ${qty}x ${product.name.slice(0, 28)}... to cart`);
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.qty + delta;
          if (nextQty > item.stock) {
            addToast(`Max available stock (${item.stock}) reached`, 'info');
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  };

  // Every price, discount and tax figure below comes from POST /api/orders/quote (or, once an invoice has been
  // generated, from the saved order). The browser only displays them - it never works out a price itself.
  const pricing = placedOrder ? placedOrder.pricing : quote;

  const lineByProduct = useMemo(() => {
    const map = {};
    ((pricing && pricing.lines) || []).forEach((line) => {
      map[line.productId] = line;
    });
    return map;
  }, [pricing]);

  const getEffectiveUnitPrice = (item) => {
    const line = lineByProduct[item.id];
    return line ? Number(line.unitPrice) : Number(item.price);
  };

  const cartMetrics = useMemo(() => {
    const num = (v) => (v === null || v === undefined ? 0 : Number(v));
    const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);
    const grandTotal = num(pricing && pricing.grandTotal);
    const freeDeliveryThreshold = num(pricing && pricing.freeDeliveryThreshold) || 10000;
    return {
      totalItems,
      rawSubtotal: num(pricing && pricing.subtotal),
      couponDiscount: num(pricing && pricing.couponDiscount),
      couponPercent: num(pricing && pricing.couponPercent),
      grandTotal,
      taxableValue: num(pricing && pricing.taxableValue),
      cgst: num(pricing && pricing.cgst),
      sgst: num(pricing && pricing.sgst),
      igst: num(pricing && pricing.igst),
      gstTotal: Number((num(pricing && pricing.cgst) + num(pricing && pricing.sgst) + num(pricing && pricing.igst)).toFixed(2)),
      totalSavings: num(pricing && pricing.totalSavings),
      freeDeliveryThreshold,
      deliveryProgress: Math.min(100, Math.round((grandTotal / freeDeliveryThreshold) * 100)), // progress-bar width only
      isFreeDelivery: Boolean(pricing && pricing.freeDelivery)
    };
  }, [cart, pricing]);

  // Ask the server to price the basket whenever it, the coupon or a (complete) buyer GSTIN changes.
  const cartKey = cart.map((item) => `${item.id}:${item.qty}`).join(',');
  const quoteGstin = buyerDetails.gstin.trim().length === 15 ? buyerDetails.gstin.trim() : '';

  useEffect(() => {
    if (cart.length === 0) {
      setQuote(null);
      setQuoteError('');
      setQuoteLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setQuoteLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await api.quoteCart(
          {
            items: cart.map((item) => ({ productId: item.id, qty: item.qty })),
            couponCode: appliedCoupon,
            buyerGstin: quoteGstin
          },
          controller.signal
        );
        setQuote(result);
        setQuoteError('');
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err.code === 'COUPON_MIN_ORDER' || err.code === 'INVALID_COUPON') {
          addToast(describeError(err), 'error');
          setAppliedCoupon(''); // the effect re-runs and prices the basket without the coupon
          return;
        }
        setQuote(null);
        setQuoteError(describeError(err));
      } finally {
        if (!controller.signal.aborted) setQuoteLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, appliedCoupon, quoteGstin]);

  // A new checkout attempt (different basket / coupon / buyer / payment method) must not reuse an old idempotency key.
  useEffect(() => {
    requestIdRef.current = null;
  }, [cartKey, appliedCoupon, buyerDetails.name, buyerDetails.phone, buyerDetails.address, buyerDetails.gstin, buyerDetails.paymentMethod]);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon('');
      return;
    }
    setAppliedCoupon(code); // the server validates it (minimum order etc.) when it prices the basket
  };

  // --- WISHLIST & COMPARE ---
  const toggleWishlist = (id) => {
    setWishlist((prev) => {
      if (prev.includes(id)) {
        addToast('Removed from saved items', 'info');
        return prev.filter((item) => item !== id);
      }
      addToast('Saved to your project wishlist');
      return [...prev, id];
    });
  };

  const toggleCompare = (product) => {
    setCompareList((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        return prev.filter((p) => p.id !== product.id);
      }
      if (prev.length >= 3) {
        addToast('You can compare up to 3 products at once', 'info');
        return prev;
      }
      addToast(`Added ${product.brand} item to comparison`);
      return [...prev, product];
    });
  };

  // --- SMART ELECTRICAL LOAD CALCULATOR ENGINE ---
  const loadAnalysis = useMemo(() => {
    const watts =
      appliances.fans * 65 +
      appliances.ledLights * 20 +
      appliances.tvFridge * 250 +
      appliances.ac15Ton * 1600 +
      appliances.geyser2kW * 2000 +
      appliances.criPump1HP * 750;

    const amps = +(watts / 230).toFixed(1);
    const safetyAmps = +(amps * 1.25).toFixed(1);

    let wireGauge = '1.5 sq.mm Finolex FRLS';
    let recommendedWireId = 'BE-101';
    let mcbRating = '16A Schneider Acti9 SP MCB';
    let recommendedMcbId = 'BE-105';

    if (safetyAmps > 14 && safetyAmps <= 26) {
      wireGauge = '2.5 sq.mm Finolex FRLS Power Wire';
      recommendedWireId = 'BE-102';
      mcbRating = '32A Schneider Easy9 DP MCB';
      recommendedMcbId = 'BE-104';
    } else if (safetyAmps > 26) {
      wireGauge = '4.0 sq.mm Heavy Duty Finolex Cable + 2.5 sq.mm Sub-lines';
      recommendedWireId = 'BE-102';
      mcbRating = '32A Schneider DP Main Isolator + 16A SP Breakers';
      recommendedMcbId = 'BE-104';
    }

    return {
      watts,
      amps,
      safetyAmps,
      wireGauge,
      mcbRating,
      recommendedWireId,
      recommendedMcbId
    };
  }, [appliances]);

  const addRecommendedKitToCart = () => {
    const wireProd = products.find((p) => p.id === loadAnalysis.recommendedWireId);
    const mcbProd = products.find((p) => p.id === loadAnalysis.recommendedMcbId);
    if (wireProd) addToCart(wireProd, 1);
    if (mcbProd) addToCart(mcbProd, 2);
    if (appliances.criPump1HP > 0) {
      const pumpProd = products.find((p) => p.id === 'BE-106');
      if (pumpProd) addToCart(pumpProd, 1);
    }
    setIsLoadCalcOpen(false);
    setIsCartOpen(true);
  };

  // --- WHATSAPP ORDER & DISPATCH ---
  const sendWhatsAppOrder = () => {
    const lines = (pricing && pricing.lines) || [];
    if (lines.length === 0) {
      addToast('Add items to your cart first', 'error');
      return;
    }
    let msg = `*NEW ORDER - BALAJI ELECTRICALS (NAMAKKAL)*\n`;
    msg += `Address: 7/149, NH-44 Bypass, Kalangani\n`;
    msg += `------------------------------------------\n`;
    if (placedOrder) msg += `Order Ref: ${placedOrder.invoiceNumber || placedOrder.orderRef}\n`;
    lines.forEach((line, idx) => {
      msg += `${idx + 1}. *${line.name}*\n   Qty: ${line.qty} x ₹${fmt(line.unitPrice)} = ₹${fmt(line.lineTotal)}\n`;
    });
    msg += `------------------------------------------\n`;
    if (cartMetrics.couponDiscount > 0) {
      msg += `Coupon Discount (${pricing.couponCode}): -₹${fmt(cartMetrics.couponDiscount)}\n`;
    }
    msg += `*Grand Total (Incl. GST): ₹${fmt(cartMetrics.grandTotal)}*\n`;
    msg += `Delivery Mode: ${
      cartMetrics.isFreeDelivery
        ? `FREE Local Site Delivery (> ₹${fmt(cartMetrics.freeDeliveryThreshold)})`
        : buyerDetails.fulfillment
    }\n`;
    if (buyerDetails.name) msg += `Customer: ${buyerDetails.name} (${buyerDetails.phone})\n`;
    if (buyerDetails.gstin) msg += `Customer GSTIN: ${buyerDetails.gstin}\n`;

    window.open(
      `https://wa.me/919442190934?text=${encodeURIComponent(msg)}`,
      '_blank'
    );
  };

  const handleElectricianBooking = async (e) => {
    e.preventDefault();
    setBookingLoading(true);
    try {
      const res = await api.createBooking({
        customerName: bookingForm.name,
        customerPhone: bookingForm.phone,
        customerAddress: bookingForm.address,
        serviceId: selectedService.id,
        serviceTitle: selectedService.title,
        preferredTime: `${bookingForm.date} (${bookingForm.slot})`,
        notes: bookingForm.notes || null
      });
      setBookingConfirmed(res);
      addToast(`Booking ${res.bookingRef} registered! Automated WhatsApp dispatched.`);
    } catch (err) {
      // Fallback: direct WhatsApp link
      const estTotal =
        selectedService.rate > 0
          ? `₹${selectedService.rate * serviceUnits}`
          : 'Free On-Site Measurement';
      let msg = `*ELECTRICIAN DISPATCH REQUEST - BALAJI ELECTRICALS*\n`;
      msg += `Service: *${selectedService.title}*\n`;
      msg += `Units / Points: ${serviceUnits} (${estTotal})\n`;
      msg += `Customer: ${bookingForm.name} (${bookingForm.phone})\n`;
      msg += `Location: ${bookingForm.address}\n`;
      msg += `Preferred Slot: ${bookingForm.date} | ${bookingForm.slot}\n`;
      if (bookingForm.notes) msg += `Note: ${bookingForm.notes}\n`;

      addToast('Opening WhatsApp to confirm technician dispatch!');
      window.open(
        `https://wa.me/919442190934?text=${encodeURIComponent(msg)}`,
        '_blank'
      );
    } finally {
      setBookingLoading(false);
    }
  };

  // --- CHECKOUT: save the order (the server prices it, numbers the invoice and checks stock) ---
  const handlePlaceOrder = async () => {
    if (placing || placedOrder) return;
    if (cart.length === 0) {
      addToast('Add items to your cart first', 'error');
      return;
    }
    const name = buyerDetails.name.trim();
    const phone = buyerDetails.phone.trim();
    const address = buyerDetails.address.trim();
    if (!name || !phone || !address) {
      setPlaceError('Please enter customer name, phone number and delivery address to generate the invoice.');
      setPlaceErrorCode('');
      return;
    }
    if (!requestIdRef.current) requestIdRef.current = newRequestId();
    setPlacing(true);
    setPlaceError('');
    setPlaceErrorCode('');
    try {
      const order = await api.placeOrder({
        customer: { name, phone, address, gstin: buyerDetails.gstin.trim() || null },
        items: cart.map((item) => ({ productId: item.id, qty: item.qty })),
        couponCode: appliedCoupon || null,
        fulfillment: buyerDetails.fulfillment,
        clientRequestId: requestIdRef.current,
        whatsappOptIn: buyerDetails.whatsappOptIn,
        whatsappPhone: buyerDetails.whatsappPhone ? buyerDetails.whatsappPhone.trim() : null,
        paymentMethod: buyerDetails.paymentMethod
      });
      setPlacedOrder(order);
      setRecentOrders((prev) => {
        const filtered = prev.filter((o) => o.id !== order.id);
        return [{ id: order.id, orderRef: order.orderRef, publicToken: order.publicToken, createdAt: order.createdAt }, ...filtered].slice(0, 10);
      });
      setCart([]);
      setAppliedCoupon('');
      setCouponInput('');
      addToast(
        order.paymentMethod === 'CASH_AT_STORE'
          ? `Order ${order.orderRef} placed (Pay at Store / Cash).`
          : `Order ${order.orderRef} placed! Complete UPI payment & enter 12-digit UTR.`
      );
    } catch (err) {
      setPlaceError(describeError(err));
      setPlaceErrorCode(err?.code || '');
    } finally {
      setPlacing(false);
    }
  };

  const closeInvoiceModal = () => {
    setIsInvoiceModalOpen(false);
    setPlaceError('');
    setPlaceErrorCode('');
    if (placedOrder) {
      setPlacedOrder(null);
      setUpiRefInput('');
      setShowQrOverride(false);
      setBuyerDetails((prev) => ({
        ...prev,
        name: '',
        phone: '',
        address: '',
        gstin: '',
        paymentMethod: 'UPI'
      }));
      requestIdRef.current = null;
    }
  };

  const openMyOrders = async () => {
    setIsMyOrdersOpen(true);
    if (recentOrders.length === 0) {
      setMyOrdersData([]);
      return;
    }
    setMyOrdersLoading(true);
    try {
      const settled = await Promise.allSettled(
        recentOrders.map((entry) => api.getOrder(entry.id, entry.publicToken))
      );
      const loaded = settled
        .filter((r) => r.status === 'fulfilled' && r.value)
        .map((r) => r.value);
      setMyOrdersData(loaded);
    } finally {
      setMyOrdersLoading(false);
    }
  };

  const handleCustomerCancelOrder = async (order) => {
    if (!window.confirm(`Cancel open order ${order.orderRef}?`)) return;
    setCancellingOrderId(order.id);
    try {
      const updated = await api.cancelOrder(order.id, order.publicToken);
      setMyOrdersData((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (placedOrder && placedOrder.id === updated.id) {
        setPlacedOrder(updated);
      }
      setPlaceError('');
      setPlaceErrorCode('');
      addToast(`Order ${order.orderRef} cancelled.`);
    } catch (err) {
      addToast(describeError(err), 'error');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleResumeOrder = (order) => {
    setIsMyOrdersOpen(false);
    setPlaceError('');
    setPlaceErrorCode('');
    setUpiRefInput('');
    setShowQrOverride(false);
    setPlacedOrder(order);
    setBuyerDetails((prev) => ({
      ...prev,
      name: order.buyer?.name || '',
      phone: order.buyer?.phone || '',
      address: order.buyer?.address || '',
      gstin: order.buyer?.gstin || '',
      paymentMethod: order.paymentMethod || 'UPI'
    }));
    setIsInvoiceModalOpen(true);
  };

  // Live poll payment status while invoice / QR modal is open; stop once PAID or CANCELLED (or closed)
  useEffect(() => {
    if (
      (!isInvoiceModalOpen && !isZoomedQrOpen) ||
      !placedOrder ||
      placedOrder.paymentStatus === 'PAID' ||
      placedOrder.status === 'CANCELLED'
    ) {
      return;
    }
    let active = true;
    const controller = new AbortController();
    const checkStatus = async () => {
      try {
        const res = await api.getOrderPaymentStatus(placedOrder.id, placedOrder.publicToken, controller.signal);
        if (!active) return;
        setPlacedOrder((prev) =>
          prev && prev.id === res.id
            ? {
                ...prev,
                orderRef: res.orderRef || prev.orderRef,
                invoiceNumber: res.invoiceNumber || prev.invoiceNumber,
                invoiceDate: res.invoiceDate || prev.invoiceDate,
                status: res.status,
                paymentMethod: res.paymentMethod || prev.paymentMethod,
                paymentStatus: res.paymentStatus,
                paidAt: res.paidAt,
                paidAmount: res.paidAmount,
                paidBy: res.paidBy,
                upiReference: res.upiReference || prev.upiReference,
                paymentReportedAt: res.paymentReportedAt || prev.paymentReportedAt,
                refundReference: res.refundReference || prev.refundReference,
                refundedBy: res.refundedBy || prev.refundedBy,
                refundedAt: res.refundedAt || prev.refundedAt
              }
            : prev
        );
        if (res.paymentStatus === 'PAID') {
          setShowQrOverride(false);
          addToast(`Payment verified! Official Invoice ${res.invoiceNumber || res.orderRef} unlocked.`);
        } else if (res.status === 'CANCELLED') {
          addToast(`Order ${res.orderRef || placedOrder.orderRef} was cancelled.`, 'error');
        }
      } catch {
        /* ignore transient polling errors */
      }
    };
    const intervalId = setInterval(checkStatus, 4000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isInvoiceModalOpen,
    isZoomedQrOpen,
    placedOrder && placedOrder.id,
    placedOrder && placedOrder.paymentStatus,
    placedOrder && placedOrder.status
  ]);

  const isValidUtr = /^\d{12}$/.test(upiRefInput);

  const handleUtrChange = (val) => {
    setUpiRefInput(val.replace(/\D/g, '').slice(0, 12));
  };

  const handleReportPayment = async (e) => {
    if (e) e.stopPropagation();
    if (!placedOrder || reportingPayment || !isValidUtr) return;
    setReportingPayment(true);
    try {
      const res = await api.reportOrderPayment(placedOrder.id, placedOrder.publicToken, upiRefInput);
      setPlacedOrder((prev) =>
        prev
          ? {
              ...prev,
              paymentStatus: res.paymentStatus,
              paidAt: res.paidAt,
              upiReference: res.upiReference,
              paymentReportedAt: res.paymentReportedAt
            }
          : prev
      );
      setShowQrOverride(false);
      addToast('12-digit UTR submitted! Our team is verifying your payment.');
    } catch (err) {
      addToast(describeError(err), 'error');
    } finally {
      setReportingPayment(false);
    }
  };

  // --- ADMIN: LOGIN / SESSION ---
  const loadAdminProducts = async () => {
    setAdminLoading(true);
    setAdminError('');
    try {
      setAdminProducts(await api.adminListProducts());
    } catch (err) {
      if (err.status !== 401) setAdminError(describeError(err));
    } finally {
      setAdminLoading(false);
    }
  };

  const openAdmin = () => {
    if (tokenStore.get()) setActiveMode('admin');
    else setIsLoginOpen(true);
  };

  const handleAdminLoggedIn = (username) => {
    setIsLoginOpen(false);
    setActiveMode('admin');
    addToast(`Signed in as ${username}`);
  };

  const handleAdminLogout = () => {
    api.logout();
    setAdminProducts([]);
    setActiveMode('customer');
    addToast('Signed out', 'info');
  };

  useEffect(() => {
    if (activeMode === 'admin') loadAdminProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMode]);

  useEffect(() => {
    const onExpired = () => {
      setActiveMode('customer');
      setAdminProducts([]);
      setIsLoginOpen(true);
      addToast('Your admin session expired. Please sign in again.', 'error');
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- ADMIN INVENTORY HANDLERS ---
  const handleAddAdminProduct = async (e) => {
    e.preventDefault();
    if (savingSku) return;
    const price = Number(newSku.price);
    const mrp = Number(newSku.mrp);
    if (!(price > 0) || !(mrp > 0)) {
      addToast('Enter a selling price and an MRP greater than zero', 'error');
      return;
    }
    setSavingSku(true);
    try {
      const created = await api.adminCreateProduct({
        name: newSku.name.trim(),
        brand: newSku.brand,
        category: newSku.category,
        price,
        mrp,
        stock: Number(newSku.stock) || 0,
        badge: 'New Stock',
        specs: newSku.specs.trim() || 'Genuine Authorized Supply • Ready Stock at Kalangani',
        description: `${newSku.brand} electrical supply stocked at Balaji Electricals, Kalangani NH-44 Bypass.`,
        image: 'https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?auto=format&fit=crop&w=600&q=80',
        active: true
      });
      setNewSku({
        name: '',
        brand: newSku.brand,
        category: newSku.category,
        price: '',
        mrp: '',
        stock: 25,
        specs: ''
      });
      addToast(`Added "${created.name}" to live store catalog!`);
      loadAdminProducts();
      setCatalogReload((n) => n + 1);
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    } finally {
      setSavingSku(false);
    }
  };

  const adjustProductStock = async (id, delta) => {
    try {
      const updated = await api.adminSetStock(id, { delta });
      setAdminProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      addToast('Inventory count updated');
      setCatalogReload((n) => n + 1);
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    }
  };

  const toggleProductActive = async (product) => {
    try {
      if (product.active) {
        if (!window.confirm(`Hide "${product.name}" from the storefront?`)) return;
        await api.adminDeactivateProduct(product.id);
        addToast('Product hidden from the storefront', 'info');
      } else {
        await api.adminUpdateProduct(product.id, api.productToUpdateBody(product, { active: true }));
        addToast('Product is live again');
      }
      loadAdminProducts();
      setCatalogReload((n) => n + 1);
    } catch (err) {
      if (err.status !== 401) addToast(describeError(err), 'error');
    }
  };

  const handleProductSaved = (updated) => {
    setAdminProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setEditingProduct(null);
    setCatalogReload((n) => n + 1);
  };

  const scrollToId = (id) => {
    if (activeMode !== 'customer') setActiveMode('customer');
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  // Payment / unlock state & UPI URI (invoice number is issued after payment or cash confirmation)
  const paid = placedOrder?.paymentStatus === 'PAID';
  const unlocked = paid || placedOrder?.status === 'CONFIRMED';
  const reported = Boolean(placedOrder?.paymentReportedAt);
  const displayOrderNum = placedOrder ? (placedOrder.invoiceNumber || placedOrder.orderRef) : 'DRAFT';
  const upiTxnNote = placedOrder ? placedOrder.orderRef : 'DRAFT';
  const upiUri = `upi://pay?pa=praveenonline17@okicici&pn=Balaji%20Electricals&am=${Number(cartMetrics.grandTotal).toFixed(2)}&cu=INR&tn=Order%20${encodeURIComponent(upiTxnNote)}`;
  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    upiUri
  )}`;
  const upiQrZoomedUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
    upiUri
  )}`;

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col bg-slate-50 text-slate-800 antialiased selection:bg-red-600 selection:text-white">
      {/* Global Full-Bleed Reset overriding Vite's default #root / body constraints */}
      <style>{`
        html, body, #root {
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          min-height: 100vh;
          overflow-x: hidden;
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      <TopProgressBar active={catalogLoading || placing || bookingLoading || quoteLoading || adminLoading} />
      {initialBooting && <FullScreenLoader />}
      {!initialBooting && deepLinkError && (
        <div className="w-full bg-rose-50 border-b border-rose-200 text-rose-900 text-xs font-semibold print:hidden">
          <div className={`${CONTAINER_CLASS} py-2.5 flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{deepLinkError}</span>
            </div>
            <button
              type="button"
              onClick={() => setDeepLinkError('')}
              className="p-1 rounded-lg hover:bg-rose-100 text-rose-700"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= TOP ANNOUNCEMENT & LOCATION BAR ================= */}
      <div className="w-full bg-slate-950 text-slate-300 text-xs py-2 border-b border-slate-800 print:hidden">
        <div className={`${CONTAINER_CLASS} flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-4 text-[11px] sm:text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide border transition-all ${
                  isStoreOpen
                    ? 'bg-emerald-950/80 text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-950/80 text-rose-400 border-rose-500/30'
                }`}
              >
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    isStoreOpen
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-red-500'
                  }`}
                />
                {isStoreOpen ? 'Open' : 'Closed'}
              </span>
              <span className="text-slate-300 font-medium">
                Mon–Sat: 9 AM – 9 PM | Sun: 9 AM – 1:30 PM
              </span>
            </div>
            <span className="hidden md:inline text-slate-700">|</span>
            <span className="hidden md:flex items-center gap-1.5 text-slate-300 font-medium">
              <MapPin className="w-3.5 h-3.5 text-red-500" />
              NH-44 Bye-Pass, Kalangani, Namakkal
            </span>
          </div>

          <div className="flex items-center gap-4 ml-auto text-[11px] sm:text-xs">
            <a
              href="tel:+919442190934"
              className="flex items-center gap-1.5 text-slate-200 hover:text-red-400 font-medium transition"
            >
              <Phone className="w-3.5 h-3.5 text-red-500" /> +91 94421 90934
            </a>
            <a
              href="tel:+919789776313"
              className="hidden sm:flex items-center gap-1 text-slate-200 hover:text-red-400 font-medium transition"
            >
              +91 97897 76313
            </a>
            <span className="text-slate-700">|</span>

            {/* Mode Switcher: Shop vs Admin */}
            <div className="flex items-center gap-1 bg-slate-900 px-1.5 py-0.5 rounded-full border border-slate-800">
              <button
                onClick={() => setActiveMode('customer')}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition ${
                  activeMode === 'customer'
                    ? 'bg-red-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Shop
              </button>
              <button
                onClick={openAdmin}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition ${
                  activeMode === 'admin'
                    ? 'bg-red-600 text-white font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ================= STICKY BRAND HEADER ================= */}
      <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs print:hidden">
        <div className={`${CONTAINER_CLASS} py-3.5 flex items-center justify-between gap-4`}>
          {/* Brand Identity */}
          <div
            onClick={() => scrollToId('catalogSection')}
            className="flex items-center gap-3.5 cursor-pointer group select-none"
          >
            <BalajiLogo />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-none">
                  BALAJI <span className="text-red-600">ELECTRICALS</span>
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-red-50 text-red-700 rounded-md border border-red-200">
                  NAMAKKAL
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 font-medium tracking-tight mt-1">
                Powering Homes, Farms &amp; Industries with Trusted Electricals
              </p>
            </div>
          </div>

          {/* Interactive Search Bar Trigger */}
          <div className="hidden lg:flex flex-1 max-w-md xl:max-w-lg mx-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Finolex wire, C.R.I. pump, Schneider MCB..."
                className="w-full pl-10 pr-16 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-600 transition"
              />
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => setIsSearchModalOpen(true)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded font-mono hover:bg-slate-300"
                >
                  Ctrl+K
                </button>
              )}
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* WhatsApp Chat Button */}
            <a
              href="https://wa.me/919442190934?text=Hello%20Balaji%20Electricals,%20I%20have%20an%20enquiry%20regarding%20electrical%20supplies"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>WhatsApp Chat</span>
            </a>

            {/* Book Electrician Button */}
            <button
              onClick={() => scrollToId('electricianSection')}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition"
            >
              <Wrench className="w-4 h-4 text-red-600" />
              <span>Book Electrician</span>
            </button>

            {/* Smart Wire & Load Calculator Button */}
            <button
              onClick={() => setIsLoadCalcOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition"
              title="Smart Electrical Load & Wire Calculator"
            >
              <Calculator className="w-4 h-4 text-amber-600" />
              <span className="hidden xl:inline">Load Calc</span>
            </button>

            {/* My Recent Orders Button */}
            <button
              onClick={openMyOrders}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition"
              title="View, pay or cancel your recent orders"
            >
              <Package className="w-4 h-4 text-red-600" />
              <span className="hidden sm:inline">My Orders</span>
              {recentOrders.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-black">
                  {recentOrders.length}
                </span>
              )}
            </button>

            {/* Slide-Out Cart Button */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-red-600 text-white transition flex items-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline text-xs font-bold">Cart</span>
              <span className="bg-red-600 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {cartMetrics.totalItems}
              </span>
            </button>
          </div>
        </div>

        {/* Category Ribbon Bar */}
        <nav className="w-full bg-slate-900 text-slate-300 text-xs border-t border-slate-800">
          <div className={`${CONTAINER_CLASS} flex items-center justify-between overflow-x-auto py-2 gap-2 no-scrollbar`}>
            <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
              {['All Categories', ...categoryNames].map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    scrollToId('catalogSection');
                  }}
                  className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

          </div>
        </nav>
      </header>

      {/* ================= MAIN VIEW SWITCHER ================= */}
      {activeMode === 'customer' ? (
        <main className="flex-1 w-full print:hidden">
          {/* ================= HERO SECTION ================= */}
          <section className="w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white py-10 lg:py-16 border-b border-slate-800 relative overflow-hidden">
            <div className={`${CONTAINER_CLASS} grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center relative z-10`}>
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4 text-red-400" />
                  <span>Authorized Stockist: Finolex • Schneider • C.R.I. Pumps • Legrand</span>
                </div>

                <h2 className="text-3xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-tight">
                  100% Genuine Electricals at{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-amber-300 to-amber-500">
                    Kalangani NH-44 Bypass.
                  </span>
                </h2>

                <p className="text-slate-300 text-xs sm:text-sm xl:text-base max-w-2xl leading-relaxed">
                  Supplying ISI-certified Flame Guard house wires, industrial MCB switchgears, high-head C.R.I. agricultural &amp; domestic pumps, and rigid PVC conduits for homes, poultry farms, and contractors across Namakkal.
                </p>

                {/* Interactive Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => scrollToId('catalogSection')}
                    className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm shadow-lg shadow-red-600/30 flex items-center gap-2 transition transform active:scale-95"
                  >
                    <Package className="w-4 h-4" />
                    <span>Explore Store Catalog</span>
                  </button>

                  <button
                    onClick={() => setIsLoadCalcOpen(true)}
                    className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 transition shadow-md"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>Smart Wire &amp; Load Calculator</span>
                  </button>

                  <button
                    onClick={() => scrollToId('locationSection')}
                    className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition"
                  >
                    <MapPin className="w-4 h-4 text-red-400" />
                    <span>Store Map</span>
                  </button>
                </div>

                {/* Key Highlights */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-slate-800/80 text-xs">
                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-amber-400 font-extrabold block">Free Delivery</span>
                    <span className="text-[11px] text-slate-400">Orders &gt; ₹10,000 (5 km)</span>
                  </div>
                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-emerald-400 font-extrabold block">GST Billing</span>
                    <span className="text-[11px] text-slate-400">33BIBPR8021G1ZH</span>
                  </div>
                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-red-400 font-extrabold block">Direct UPI Pay</span>
                    <span className="text-[11px] text-slate-400">Instant QR Checkout</span>
                  </div>
                  <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800">
                    <span className="text-blue-400 font-extrabold block">On-Call Wiremen</span>
                    <span className="text-[11px] text-slate-400">Doorstep Installation</span>
                  </div>
                </div>
              </div>

              {/* Right Hero Card: Quick Store Dispatch & WhatsApp List */}
              <div className="lg:col-span-5">
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-6 xl:p-7 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-400">
                        Express Counter &amp; Van Dispatch
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                        Balaji Electricals — Kalangani
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Open
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs text-slate-300">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                      <span>
                        7/149, Main Road (NH-44 Salem - Namakkal Bye-Pass), Kalangani, Namakkal - 637014
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Phone className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span className="font-mono font-bold text-white">
                        +91 94421 90934 / +91 97897 76313
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      <div className="flex items-center gap-2">
                        <span>Mon – Sat: 9:00 AM – 9:00 PM | Sun: Half Day</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            isStoreOpen
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-red-500/10 text-red-400 border-red-500/30'
                          }`}
                        >
                          {isStoreOpen ? 'Open Now' : 'Closed Now'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Have a handwritten electrician material slip?</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Send a photo of your building wiring or borewell motor material list on WhatsApp for wholesale contractor pricing.
                    </p>
                    <a
                      href="https://wa.me/919442190934?text=Hello%20Balaji%20Electricals,%20I%20want%20to%20share%20my%20electrical%20material%20list%20for%20quotation."
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send Material List on WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ================= AUTHORIZED BRANDS RIBBON ================= */}
          <section className="w-full bg-white border-b border-slate-200 py-4">
            <div className={`${CONTAINER_CLASS} flex flex-wrap items-center justify-between gap-4`}>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Click Brand to Filter:
              </span>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {['All', ...brandNames].map((brand) => (
                  <button
                    key={brand}
                    onClick={() => setSelectedBrand(brand)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition border ${
                      selectedBrand === brand
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-red-600 hover:text-red-600'
                    }`}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* ================= PRODUCT CATALOG SECTION ================= */}
          <section id="catalogSection" className={`${CONTAINER_CLASS} py-10`}>
            {/* Filter Controls Bar */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs mb-8 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                    Authorized Store Inventory
                  </h2>
                  <p className="text-xs text-slate-500">
                    Showing <strong>{filteredProducts.length}</strong> genuine items • Prices inclusive of 18% GST
                  </p>
                </div>

                {/* Mobile Search & Sort Controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative lg:hidden flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search items..."
                      className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>

                  {/* Price Slider */}
                  <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-bold text-slate-600">
                      Max: ₹{maxPrice.toLocaleString('en-IN')}
                    </span>
                    <input
                      type="range"
                      min="100"
                      max="12000"
                      step="100"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(Number(e.target.value))}
                      className="w-24 accent-red-600 cursor-pointer"
                    />
                  </div>

                  {/* In-Stock Checkbox */}
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                      className="rounded text-red-600"
                    />
                    <span>In-Stock</span>
                  </label>

                  {/* Sort Select */}
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold py-1.5 px-2.5 focus:outline-none focus:ring-2 focus:ring-red-600"
                    >
                      <option value="popular">Most Popular</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                      <option value="discount">Highest Discount</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Active Filter Chips */}
              {(selectedCategory !== 'All Categories' ||
                selectedBrand !== 'All' ||
                searchQuery ||
                maxPrice < 12000) && (
                <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-400 font-semibold">Active Filters:</span>
                  {selectedCategory !== 'All Categories' && (
                    <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-bold flex items-center gap-1">
                      {selectedCategory}
                      <X
                        className="w-3 h-3 cursor-pointer"
                        onClick={() => setSelectedCategory('All Categories')}
                      />
                    </span>
                  )}
                  {selectedBrand !== 'All' && (
                    <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white font-bold flex items-center gap-1">
                      {selectedBrand}
                      <X
                        className="w-3 h-3 cursor-pointer"
                        onClick={() => setSelectedBrand('All')}
                      />
                    </span>
                  )}
                  {searchQuery && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold flex items-center gap-1">
                      &ldquo;{searchQuery}&rdquo;
                      <X
                        className="w-3 h-3 cursor-pointer"
                        onClick={() => setSearchQuery('')}
                      />
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setSelectedCategory('All Categories');
                      setSelectedBrand('All');
                      setSearchQuery('');
                      setMaxPrice(12000);
                      setInStockOnly(false);
                    }}
                    className="text-red-600 font-bold hover:underline ml-auto"
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            {/* Product Grid - Responsive across Mobile, Laptop, Monitor & TV */}
            {catalogError ? (
              <div className="bg-white rounded-2xl border border-rose-200 p-12 text-center space-y-3">
                <Package className="w-12 h-12 text-rose-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">Could not load the catalogue</h3>
                <p className="text-xs text-rose-700 max-w-sm mx-auto">{catalogError}</p>
                <button
                  onClick={() => setCatalogReload((n) => n + 1)}
                  className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-xl"
                >
                  Try Again
                </button>
              </div>
            ) : catalogLoading && filteredProducts.length === 0 ? (
              <ProductGridSkeleton count={12} />
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <Package className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">
                  No matching electrical supplies found
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try clearing your brand or price filters, or message us directly on WhatsApp for custom items.
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory('All Categories');
                    setSelectedBrand('All');
                    setSearchQuery('');
                    setMaxPrice(12000);
                  }}
                  className="px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-xl"
                >
                  Reset Catalog Filters
                </button>
              </div>
            ) : (
              <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-5 transition-opacity duration-200 ${catalogLoading ? 'opacity-60' : ''}`}>
                {filteredProducts.map((item) => {
                  const displayPrice = item.price;
                  const discountPct = Math.round(
                    ((item.mrp - displayPrice) / item.mrp) * 100
                  );
                  const isSaved = wishlist.includes(item.id);
                  const isCompared = compareList.some((c) => c.id === item.id);

                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group"
                    >
                      <div>
                        {/* Image Header */}
                        <div className="relative h-48 bg-slate-100 overflow-hidden">
                          <img
                            src={item.image}
                            alt={item.name}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80';
                            }}
                            onClick={() => setQuickViewProduct(item)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                          />
                          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
                            <span className="px-2 py-0.5 rounded-md bg-slate-900/90 text-white text-[10px] font-extrabold uppercase tracking-wider">
                              {item.brand}
                            </span>
                            {item.badge && (
                              <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-bold shadow-xs">
                                {item.badge}
                              </span>
                            )}
                          </div>

                          {/* Wishlist & Compare Floating Buttons */}
                          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
                            <button
                              onClick={() => toggleWishlist(item.id)}
                              className={`p-1.5 rounded-full backdrop-blur-md transition ${
                                isSaved
                                  ? 'bg-red-600 text-white'
                                  : 'bg-white/90 text-slate-700 hover:text-red-600'
                              }`}
                              title="Save to Wishlist"
                            >
                              <Heart className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              onClick={() => toggleCompare(item)}
                              className={`p-1.5 rounded-full backdrop-blur-md transition ${
                                isCompared
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-white/90 text-slate-700 hover:text-amber-600'
                              }`}
                              title="Compare Specs"
                            >
                              <Layers className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold">
                            {discountPct}% OFF
                          </span>

                          <div className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold flex items-center gap-1">
                            <Star className="w-3 h-3 text-amber-400 fill-current" />
                            <span>
                              {item.rating} ({item.reviews})
                            </span>
                          </div>
                        </div>

                        {/* Card Content */}
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase">
                            <span>{item.category}</span>
                            <span className="font-mono text-slate-500">{item.isiCode}</span>
                          </div>

                          <h3
                            onClick={() => setQuickViewProduct(item)}
                            className="font-bold text-slate-900 text-sm leading-snug line-clamp-2 hover:text-red-600 cursor-pointer transition"
                          >
                            {item.name}
                          </h3>

                          <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono truncate">
                            ⚡ {item.specs}
                          </p>
                        </div>
                      </div>

                      {/* Price & Action Footer */}
                      <div className="p-4 pt-0 space-y-3">
                        <div className="flex items-end justify-between border-t border-slate-100 pt-3">
                          <div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-lg font-black text-slate-900">
                                ₹{displayPrice.toLocaleString('en-IN')}
                              </span>
                              <span className="text-xs text-slate-400 line-through">
                                ₹{item.mrp.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="text-[10px] text-emerald-700 font-bold">
                              Bulk ({item.bulkMinQty}+): ₹{item.bulkPrice}/unit
                            </div>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              item.stock > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {item.stock > 0 ? `${item.stock} in stock` : 'Out of Stock'}
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          <button
                            onClick={() => setQuickViewProduct(item)}
                            className="col-span-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center transition"
                            title="Technical Specs"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => addToCart(item, 1)}
                            disabled={item.stock <= 0}
                            className="col-span-3 py-2 rounded-xl bg-slate-900 hover:bg-red-600 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-xs active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Add to Cart</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ================= ON-DEMAND ELECTRICIAN BOOKING SECTION ================= */}
          <section
            id="electricianSection"
            className="w-full bg-slate-900 text-white py-14 border-t border-slate-800"
          >
            <div className={CONTAINER_CLASS}>
              <div className="text-center max-w-2xl mx-auto mb-10">
                <span className="text-xs font-extrabold uppercase tracking-widest text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                  Doorstep Technical Support
                </span>
                <h2 className="text-2xl sm:text-3xl font-black mt-2">
                  Book a Certified Electrician in Namakkal
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Transparent labor charges for fan installations, MCB trip repairs, C.R.I. borewell starter wiring, and full house rewiring estimates.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Service Picker Cards */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {ELECTRICIAN_SERVICES.map((srv) => {
                    const isSelected = selectedService.id === srv.id;
                    return (
                      <div
                        key={srv.id}
                        onClick={() => setSelectedService(srv)}
                        className={`p-5 rounded-2xl border-2 cursor-pointer transition ${
                          isSelected
                            ? 'bg-slate-800 border-red-500 shadow-lg'
                            : 'bg-slate-800/60 border-slate-700/80 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-600/20 text-red-300 border border-red-500/30">
                            {srv.badge}
                          </span>
                          <span className="text-base font-black text-amber-400">
                            {srv.rate > 0 ? `₹${srv.rate}` : 'FREE'}
                            <span className="text-[10px] text-slate-400 font-normal ml-1">
                              {srv.unit}
                            </span>
                          </span>
                        </div>
                        <h4 className="font-bold text-white text-sm">{srv.title}</h4>
                        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                          {srv.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Interactive Booking Form */}
                <div className="lg:col-span-5 bg-white text-slate-900 p-6 rounded-2xl shadow-2xl border border-slate-200">
                  <h3 className="text-base font-black flex items-center gap-2 mb-1">
                    <UserCheck className="w-5 h-5 text-red-600" />
                    <span>Schedule Technician Visit</span>
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Instant confirmation via Balaji Electricals WhatsApp desk.
                  </p>

                  <form onSubmit={handleElectricianBooking} className="space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-red-50 border border-red-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-red-700 block">
                          Selected Service
                        </span>
                        <strong className="text-slate-900">{selectedService.title}</strong>
                      </div>
                      {selectedService.rate > 0 && (
                        <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-red-200">
                          <span className="text-[10px] font-bold text-slate-500">Qty:</span>
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={serviceUnits}
                            onChange={(e) =>
                              setServiceUnits(Math.max(1, Number(e.target.value)))
                            }
                            className="w-10 text-center font-bold text-slate-900 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Your Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Full Name"
                          value={bookingForm.name}
                          onChange={(e) =>
                            setBookingForm({ ...bookingForm, name: e.target.value })
                          }
                          className="w-full py-2 px-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="10-digit Mobile"
                          value={bookingForm.phone}
                          onChange={(e) =>
                            setBookingForm({ ...bookingForm, phone: e.target.value })
                          }
                          className="w-full py-2 px-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Site / Home Address in Namakkal *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Door No, Street, Village / Kalangani Landmark"
                        value={bookingForm.address}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, address: e.target.value })
                        }
                        className="w-full py-2 px-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Preferred Date
                        </label>
                        <input
                          type="date"
                          required
                          value={bookingForm.date}
                          onChange={(e) =>
                            setBookingForm({ ...bookingForm, date: e.target.value })
                          }
                          className="w-full py-2 px-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-700 block mb-1">
                          Time Slot
                        </label>
                        <select
                          value={bookingForm.slot}
                          onChange={(e) =>
                            setBookingForm({ ...bookingForm, slot: e.target.value })
                          }
                          className="w-full py-2 px-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:outline-none font-semibold"
                        >
                          <option>Morning (09:00 AM - 01:00 PM)</option>
                          <option>Afternoon (01:00 PM - 05:00 PM)</option>
                          <option>Evening (05:00 PM - 08:30 PM)</option>
                        </select>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <span className="text-slate-600 font-medium">
                        Estimated Labor Charge:
                      </span>
                      <span className="text-base font-black text-red-600">
                        {selectedService.rate > 0
                          ? `₹${(selectedService.rate * serviceUnits).toLocaleString(
                              'en-IN'
                            )}`
                          : 'Free Site Estimate'}
                      </span>
                    </div>

                    {bookingConfirmed ? (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3 text-xs animate-in fade-in">
                        <div className="flex items-center gap-2 text-emerald-900 font-bold">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                          <span>Service Booking Confirmed!</span>
                        </div>
                        <div className="bg-white p-3 rounded-lg border border-emerald-100 space-y-1 text-slate-700">
                          <div><strong>Booking Reference:</strong> <span className="font-mono font-bold text-red-600">{bookingConfirmed.bookingRef}</span></div>
                          <div><strong>Service:</strong> {bookingConfirmed.serviceTitle}</div>
                          <div><strong>Time Slot:</strong> {bookingConfirmed.preferredTime}</div>
                          <div><strong>Site Address:</strong> {bookingConfirmed.customerAddress}</div>
                        </div>
                        <p className="text-[11px] text-emerald-800">
                          Automated WhatsApp confirmation has been dispatched to <strong>+91 {bookingConfirmed.customerPhone}</strong>. Our Kalangani technician desk will call before arriving.
                        </p>
                        <a
                          href={`https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                            `Hello Balaji Electricals, I registered Electrician Service Booking #${bookingConfirmed.bookingRef}.\nCustomer: ${bookingConfirmed.customerName} (${bookingConfirmed.customerPhone})\nService: ${bookingConfirmed.serviceTitle}\nSlot: ${bookingConfirmed.preferredTime}\nSite: ${bookingConfirmed.customerAddress}\nPlease confirm technician dispatch!`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-2 shadow"
                        >
                          <MessageCircle className="w-4 h-4" /> Connect with Technician Desk on WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => setBookingConfirmed(null)}
                          className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-xs"
                        >
                          Book Another Service
                        </button>
                      </div>
                    ) : (
                      <button
                        type="submit"
                        disabled={bookingLoading}
                        className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md transition"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{bookingLoading ? 'Registering Booking…' : 'Register Service & Dispatch WhatsApp'}</span>
                      </button>
                    )}
                  </form>
                </div>
              </div>
            </div>
          </section>

          {/* ================= STORE LOCATION & GOOGLE MAPS SECTION ================= */}
          <section id="locationSection" className={`${CONTAINER_CLASS} py-12`}>
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="p-6 sm:p-8 lg:col-span-5 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-red-600 bg-red-50 px-3 py-1 rounded-full border border-red-100">
                    <MapPin className="w-3.5 h-3.5" /> NH-44 Bypass Counter
                  </span>
                  <h3 className="text-2xl font-black text-slate-900">
                    Visit Balaji Electricals
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Located directly on the Salem–Namakkal NH-44 Highway Bypass at Kalangani. Easy loading bay access for farm vehicles, tempos, and site pickups.
                  </p>

                  <div className="space-y-3 pt-2 text-xs">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-red-50 text-red-600 mt-0.5">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-slate-900 block">Store Address</strong>
                        <span className="text-slate-600">
                          7/149, Main Road (NH-44 Salem - Namakkal Bye-Pass), Kalangani, Namakkal - 637014
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-slate-900 block">Mobile &amp; WhatsApp</strong>
                        <a
                          href="tel:+919442190934"
                          className="text-red-600 font-bold hover:underline"
                        >
                          94421 90934
                        </a>{' '}
                        /{' '}
                        <a
                          href="tel:+919789776313"
                          className="text-red-600 font-bold hover:underline"
                        >
                          97897 76313
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <strong className="text-slate-900 block">Email Address</strong>
                        <a
                          href="mailto:praveensekarraj@gmail.com"
                          className="text-slate-600 hover:text-red-600"
                        >
                          praveensekarraj@gmail.com
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                <a
                  href="https://maps.app.goo.gl/W2iNoYMso1KiQxtm9?hl=en"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 bg-slate-900 hover:bg-red-600 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Open Exact Location in Google Maps</span>
                </a>
              </div>

              <div className="lg:col-span-7 min-h-[360px] bg-slate-100">
                <iframe
                  title="Balaji Electricals Kalangani Namakkal Map"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d15654.55106192138!2d78.1400!3d11.2800!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3babb0c910243bc3%3A0x6bfa3e8519a844!2sKalangani%2C%20Tamil%20Nadu!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
                  className="w-full h-full min-h-[360px] border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </section>
        </main>
      ) : (
        /* ================= STORE MANAGER ADMIN CONSOLE ================= */
        <main className={`flex-1 ${CONTAINER_CLASS} py-8 space-y-8 print:hidden`}>
          <div className="bg-slate-900 text-white p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                Store Owner Console
              </span>
              <h2 className="text-2xl font-black mt-0.5">
                Balaji Electricals — Inventory &amp; Rate Manager
              </h2>
              <p className="text-xs text-slate-400">
                Live data from the store server • GSTIN: 33BIBPR8021G1ZH
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={loadAdminProducts}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 border border-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              <button
                onClick={handleAdminLogout}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700"
              >
                Sign Out
              </button>
              <button
                onClick={() => setActiveMode('customer')}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                Back to Storefront
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Add New SKU Form */}
            <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs h-fit">
              <h3 className="text-sm font-black text-slate-900 mb-3 flex items-center gap-2">
                <Plus className="w-4 h-4 text-red-600" /> Add New Product to Catalog
              </h3>
              <form onSubmit={handleAddAdminProduct} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Finolex 6.0 sq mm Main Wire"
                    value={newSku.name}
                    onChange={(e) => setNewSku({ ...newSku, name: e.target.value })}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Brand</label>
                    <select
                      value={newSku.brand}
                      onChange={(e) => setNewSku({ ...newSku, brand: e.target.value })}
                      className="w-full py-2 px-2 border border-slate-300 rounded-xl font-semibold"
                    >
                      {brandNames.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Category
                    </label>
                    <select
                      value={newSku.category}
                      onChange={(e) =>
                        setNewSku({ ...newSku, category: e.target.value })
                      }
                      className="w-full py-2 px-2 border border-slate-300 rounded-xl font-semibold"
                    >
                      {categoryNames.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Selling ₹ *
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="1850"
                      value={newSku.price}
                      onChange={(e) => setNewSku({ ...newSku, price: e.target.value })}
                      className="w-full py-2 px-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">MRP ₹ *</label>
                    <input
                      type="number"
                      required
                      placeholder="2250"
                      value={newSku.mrp}
                      onChange={(e) => setNewSku({ ...newSku, mrp: e.target.value })}
                      className="w-full py-2 px-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Stock</label>
                    <input
                      type="number"
                      value={newSku.stock}
                      onChange={(e) => setNewSku({ ...newSku, stock: e.target.value })}
                      className="w-full py-2 px-2.5 border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Technical Specification
                  </label>
                  <input
                    type="text"
                    placeholder="1100V • 90m Coil • Pure Copper"
                    value={newSku.specs}
                    onChange={(e) => setNewSku({ ...newSku, specs: e.target.value })}
                    className="w-full py-2 px-3 border border-slate-300 rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingSku}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold rounded-xl transition"
                >
                  {savingSku ? 'Publishing…' : 'Publish Product to Catalog'}
                </button>
              </form>
            </div>

            {/* Live Stock & Price Table */}
            <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <h3 className="text-sm font-black text-slate-900 mb-4">
                Store SKUs ({adminProducts.length})
              </h3>
              {adminLoading && <p className="text-xs text-slate-500 mb-3">Loading inventory…</p>}
              {adminError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 mb-3">
                  {adminError}
                </p>
              )}
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 uppercase">
                    <th className="pb-2.5">Item</th>
                    <th className="pb-2.5">Brand</th>
                    <th className="pb-2.5">Retail ₹</th>
                    <th className="pb-2.5">Stock</th>
                    <th className="pb-2.5 text-right">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {adminProducts.map((p) => (
                    <tr key={p.id} className={`hover:bg-slate-50 ${p.active ? '' : 'opacity-50'}`}>
                      <td className="py-3 pr-2">
                        <div className="font-bold text-slate-900">
                          {p.name}
                          {!p.active && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-bold uppercase">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">{p.id}</div>
                      </td>
                      <td className="py-3 font-semibold text-slate-700">{p.brand}</td>
                      <td className="py-3 font-black text-slate-900">
                        ₹{fmt(p.price)}
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.stock > 5
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {p.stock} units
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          onClick={() => adjustProductStock(p.id, 10)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-[10px]"
                        >
                          +10
                        </button>
                        <button
                          onClick={() => adjustProductStock(p.id, -5)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-[10px]"
                        >
                          -5
                        </button>
                        <button
                          onClick={() => setEditingProduct(p)}
                          className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded font-bold text-[10px]"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => toggleProductActive(p)}
                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-bold text-[10px]"
                        >
                          {p.active ? 'Hide' : 'Restore'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <AdminOrdersPanel addToast={addToast} onInventoryChanged={loadAdminProducts} />
        </main>
      )}

      <AdminLoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onSuccess={handleAdminLoggedIn}
      />
      {editingProduct && (
        <ProductEditModal
          product={editingProduct}
          categoryOptions={categoryNames}
          brandOptions={brandNames}
          onClose={() => setEditingProduct(null)}
          onSaved={handleProductSaved}
          addToast={addToast}
        />
      )}

      {/* ================= COMPARE FLOATING BAR ================= */}
      {compareList.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-4 text-xs print:hidden">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            <span className="font-bold">
              Comparing {compareList.length}/3 Products
            </span>
          </div>
          <button
            onClick={() => setIsCompareModalOpen(true)}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 font-bold"
          >
            Compare Specs
          </button>
          <button
            onClick={() => setCompareList([])}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= SMART ELECTRICAL LOAD & WIRE CALCULATOR MODAL ================= */}
      {isLoadCalcOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Smart Electrical Load &amp; Finolex Wire Gauge Calculator
                  </h3>
                  <p className="text-xs text-slate-500">
                    Select your room or farm appliances to calculate safe MCB &amp; Copper Wire size
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLoadCalcOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Appliance Counter Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                { key: 'fans', label: 'Ceiling Fans (65W)', icon: '🌀' },
                { key: 'ledLights', label: 'LED Lights (20W)', icon: '💡' },
                { key: 'tvFridge', label: 'Fridge / TV (250W)', icon: '📺' },
                { key: 'ac15Ton', label: '1.5 Ton Split AC (1600W)', icon: '❄️' },
                { key: 'geyser2kW', label: 'Water Heater (2000W)', icon: '🚿' },
                { key: 'criPump1HP', label: 'C.R.I. 1HP Pump (750W)', icon: '💧' }
              ].map((item) => (
                <div
                  key={item.key}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between"
                >
                  <span className="font-bold text-slate-700">
                    {item.icon} {item.label}
                  </span>
                  <div className="flex items-center justify-between mt-3 bg-white rounded-lg border border-slate-200 px-2 py-1">
                    <button
                      onClick={() =>
                        setAppliances({
                          ...appliances,
                          [item.key]: Math.max(0, appliances[item.key] - 1)
                        })
                      }
                      className="font-black text-slate-600 px-1.5"
                    >
                      -
                    </button>
                    <span className="font-black text-slate-900">
                      {appliances[item.key]}
                    </span>
                    <button
                      onClick={() =>
                        setAppliances({
                          ...appliances,
                          [item.key]: appliances[item.key] + 1
                        })
                      }
                      className="font-black text-red-600 px-1.5"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Calculated Recommendation Box */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">
                    Total Connected Load
                  </span>
                  <span className="text-lg font-black text-amber-400">
                    {loadAnalysis.watts} W
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">
                    Current Draw (230V)
                  </span>
                  <span className="text-lg font-black text-white">
                    {loadAnalysis.amps} Amps
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase block">
                    Safety Margin (125%)
                  </span>
                  <span className="text-lg font-black text-emerald-400">
                    {loadAnalysis.safetyAmps} Amps
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Recommended Finolex Wire:</span>
                  <strong className="text-amber-300">{loadAnalysis.wireGauge}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Recommended Schneider Protection:</span>
                  <strong className="text-emerald-300">{loadAnalysis.mcbRating}</strong>
                </div>
              </div>

              <button
                onClick={addRecommendedKitToCart}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-lg"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Add Recommended Wire &amp; MCB Kit to Cart</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PRODUCT QUICK-VIEW MODAL ================= */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 relative">
            <button
              onClick={() => setQuickViewProduct(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <img
                  src={quickViewProduct.image}
                  alt={quickViewProduct.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80';
                  }}
                  className="w-full h-64 object-cover rounded-2xl border border-slate-200"
                />
                <div className="grid grid-cols-2 gap-2 mt-3 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block font-bold">ISI Standard</span>
                    <strong className="text-slate-800">{quickViewProduct.isiCode}</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block font-bold">Voltage Grade</span>
                    <strong className="text-slate-800">
                      {quickViewProduct.voltageGrade}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <span className="px-2.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase">
                    {quickViewProduct.brand}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 leading-snug">
                    {quickViewProduct.name}
                  </h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900">
                      ₹{quickViewProduct.price.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-slate-400 line-through">
                      ₹{quickViewProduct.mrp.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                    Contractor Bulk Price ({quickViewProduct.bulkMinQty}+ units): ₹
                    {quickViewProduct.bulkPrice}/unit
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {quickViewProduct.description}
                  </p>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    <strong>Electrician Note:</strong> {quickViewProduct.application}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => {
                      addToCart(quickViewProduct, 1);
                      setQuickViewProduct(null);
                    }}
                    className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>Add 1 Unit</span>
                  </button>
                  <button
                    onClick={() => {
                      addToCart(quickViewProduct, quickViewProduct.bulkMinQty || 5);
                      setQuickViewProduct(null);
                    }}
                    className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs"
                  >
                    Add Bulk ({quickViewProduct.bulkMinQty}+)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= PRODUCT COMPARISON MODAL ================= */}
      {isCompareModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-base font-black text-slate-900">
                Side-by-Side Technical Comparison
              </h3>
              <button
                onClick={() => setIsCompareModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-2 pr-4 text-slate-400">Attribute</th>
                    {compareList.map((item) => (
                      <th key={item.id} className="py-2 px-3 font-black text-slate-900">
                        {item.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 font-bold text-slate-500">Brand</td>
                    {compareList.map((item) => (
                      <td key={item.id} className="py-2.5 px-3 font-semibold">
                        {item.brand}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-500">Retail Price</td>
                    {compareList.map((item) => (
                      <td key={item.id} className="py-2.5 px-3 font-black text-red-600">
                        ₹{item.price.toLocaleString('en-IN')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-500">Bulk Rate</td>
                    {compareList.map((item) => (
                      <td
                        key={item.id}
                        className="py-2.5 px-3 font-bold text-emerald-700"
                      >
                        ₹{item.bulkPrice} (Min {item.bulkMinQty})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-500">ISI / Standard</td>
                    {compareList.map((item) => (
                      <td key={item.id} className="py-2.5 px-3 font-mono">
                        {item.isiCode}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-slate-500">Specifications</td>
                    {compareList.map((item) => (
                      <td key={item.id} className="py-2.5 px-3 text-slate-600">
                        {item.specs}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= CTRL+K QUICK SEARCH MODAL ================= */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-start justify-center pt-20 p-4 print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-red-600" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type product name, Finolex, C.R.I., MCB, 2.5 sq mm..."
                className="w-full text-xs font-semibold focus:outline-none"
              />
              <button
                onClick={() => setIsSearchModalOpen(false)}
                className="text-[10px] bg-slate-100 px-2 py-0.5 rounded font-mono"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {filteredProducts.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    setQuickViewProduct(p);
                    setIsSearchModalOpen(false);
                  }}
                  className="p-3 hover:bg-slate-50 flex items-center justify-between cursor-pointer text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="text-[10px] text-slate-400">{p.brand}</div>
                  </div>
                  <span className="font-black text-red-600">
                    ₹{fmt(p.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= SLIDE-OUT REACTIVE CART DRAWER ================= */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
          <div
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative w-full max-w-md bg-white h-full shadow-2xl z-10 flex flex-col justify-between">
            {/* Cart Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-red-600" />
                <h3 className="font-black text-slate-900 text-sm">
                  Your Order Basket ({cartMetrics.totalItems})
                </h3>
              </div>
              <button
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Free Delivery Progress Bar (₹10,000 Threshold) */}
            <div className="px-4 py-2.5 bg-red-50 border-b border-red-100 text-xs">
              <div className="flex justify-between font-bold mb-1">
                {cartMetrics.isFreeDelivery ? (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Free Local Site Delivery Unlocked! (Within 5 km)
                  </span>
                ) : (
                  <span className="text-slate-700">
                    Add ₹
                    {fmt(Math.max(0, cartMetrics.freeDeliveryThreshold - cartMetrics.grandTotal))}{' '}
                    more for Free Delivery
                  </span>
                )}
                <span className="text-red-600">{cartMetrics.deliveryProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-red-200 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    cartMetrics.isFreeDelivery ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                  style={{ width: `${cartMetrics.deliveryProgress}%` }}
                />
              </div>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="text-center py-16 space-y-2">
                  <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">Your cart is empty</p>
                  <p className="text-[11px] text-slate-400">
                    Add Finolex cables, Schneider MCBs, or C.R.I. pumps to get started.
                  </p>
                </div>
              ) : (
                cart.map((item) => {
                  const line = lineByProduct[item.id];
                  const unitRate = getEffectiveUnitPrice(item);
                  const isBulkApplied = Boolean(line && line.bulkApplied);
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80';
                        }}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate">
                          {item.name}
                        </h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs font-black text-red-600">
                            {line ? `₹${fmt(line.lineTotal)}` : '…'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            (₹{fmt(unitRate)}/ea)
                          </span>
                          {isBulkApplied && (
                            <span className="text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-bold">
                              Bulk Rate
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center border border-slate-300 rounded-lg bg-white text-xs font-bold">
                        <button
                          onClick={() => updateCartQty(item.id, -1)}
                          className="px-2 py-1 hover:bg-slate-100"
                        >
                          -
                        </button>
                        <span className="px-2">{item.qty}</span>
                        <button
                          onClick={() => updateCartQty(item.id, 1)}
                          className="px-2 py-1 hover:bg-slate-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Cart Footer Summary */}
            {cart.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3 text-xs">
                {quoteError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                    {quoteError}
                  </div>
                )}
                {quoteLoading && !quoteError && (
                  <div className="text-[11px] text-slate-500 font-semibold">Updating prices…</div>
                )}
                {/* Promo Code Input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Coupon code (Try BALAJI5)"
                    className="flex-1 py-1.5 px-3 border border-slate-300 rounded-lg uppercase text-xs"
                  />
                  <button
                    onClick={handleApplyCoupon}
                    className="px-3 py-1.5 bg-slate-900 text-white font-bold rounded-lg"
                  >
                    Apply
                  </button>
                </div>

                <div className="space-y-1 text-slate-600 pt-1">
                  <div className="flex justify-between">
                    <span>Taxable Value</span>
                    <span>₹{fmt(cartMetrics.taxableValue)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST (9%) + SGST (9%)</span>
                    <span>
                      ₹{fmt(cartMetrics.gstTotal)}
                    </span>
                  </div>
                  {cartMetrics.couponDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Coupon Discount ({fmt(cartMetrics.couponPercent)}%)</span>
                      <span>-₹{fmt(cartMetrics.couponDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
                    <span>Grand Total</span>
                    <span className="text-red-600 text-base">
                      {pricing ? `₹${fmt(cartMetrics.grandTotal)}` : '…'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={sendWhatsAppOrder}
                    disabled={!quote || quoteLoading}
                    className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold flex items-center justify-center gap-1.5 shadow"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Order</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsCartOpen(false);
                      setPlaceError('');
                      setPlaceErrorCode('');
                      setIsInvoiceModalOpen(true);
                    }}
                    disabled={!quote || quoteLoading}
                    className="py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold flex items-center justify-center gap-1.5 shadow"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>GST Bill &amp; UPI Pay</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ================= GST TAX INVOICE & DYNAMIC UPI QR MODAL ================= */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 print:hidden">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  GST Tax Invoice &amp; Instant UPI QR Payment
                </h3>
                <p className="text-xs text-slate-500">
                  Enter optional customer details below before printing or paying via UPI
                </p>
              </div>
              <button
                onClick={closeInvoiceModal}
                className="p-1.5 rounded-full bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Customer Input Form (Hidden on Print) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs print:hidden">
              <input
                type="text"
                placeholder="Customer / Business Name"
                value={buyerDetails.name}
                disabled={Boolean(placedOrder)}
                onChange={(e) =>
                  setBuyerDetails({ ...buyerDetails, name: e.target.value })
                }
                className="py-2 px-3 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={buyerDetails.phone}
                disabled={Boolean(placedOrder)}
                onChange={(e) =>
                  setBuyerDetails({ ...buyerDetails, phone: e.target.value })
                }
                className="py-2 px-3 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
              <input
                type="text"
                placeholder="Customer GSTIN (Optional)"
                value={buyerDetails.gstin}
                onChange={(e) =>
                  setBuyerDetails({
                    ...buyerDetails,
                    gstin: e.target.value.toUpperCase()
                  })
                }
                disabled={Boolean(placedOrder)}
                className="py-2 px-3 border border-slate-300 rounded-xl uppercase font-mono disabled:bg-slate-100"
              />
              <input
                type="text"
                placeholder="Delivery Address *"
                value={buyerDetails.address}
                disabled={Boolean(placedOrder)}
                onChange={(e) =>
                  setBuyerDetails({ ...buyerDetails, address: e.target.value })
                }
                className="sm:col-span-3 py-2 px-3 border border-slate-300 rounded-xl disabled:bg-slate-100"
              />
              {!placedOrder && (
                <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setBuyerDetails({ ...buyerDetails, paymentMethod: 'UPI' })}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      buyerDetails.paymentMethod === 'UPI'
                        ? 'border-red-600 bg-red-50/70 text-slate-900 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold">Pay Now via UPI QR</div>
                    <div className="text-[10px] text-slate-500 font-normal">Instant QR + 12-digit UTR verification</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyerDetails({ ...buyerDetails, paymentMethod: 'CASH_AT_STORE' })}
                    className={`p-2.5 rounded-xl border text-left transition ${
                      buyerDetails.paymentMethod === 'CASH_AT_STORE'
                        ? 'border-red-600 bg-red-50/70 text-slate-900 font-bold'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold">Pay at Store / Cash</div>
                    <div className="text-[10px] text-slate-500 font-normal">Pay on collection or delivery</div>
                  </button>
                </div>
              )}
              {!placedOrder && (
                <div className="sm:col-span-3 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-emerald-900">
                    <input
                      type="checkbox"
                      checked={buyerDetails.whatsappOptIn}
                      onChange={(e) =>
                        setBuyerDetails({ ...buyerDetails, whatsappOptIn: e.target.checked })
                      }
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                    />
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    <span>Send Order Acknowledgment &amp; PDF Invoice via WhatsApp</span>
                  </label>
                  {buyerDetails.whatsappOptIn && (
                    <input
                      type="tel"
                      placeholder="Alternate WhatsApp No (Optional)"
                      value={buyerDetails.whatsappPhone}
                      onChange={(e) =>
                        setBuyerDetails({ ...buyerDetails, whatsappPhone: e.target.value })
                      }
                      className="py-1 px-2.5 border border-emerald-300 rounded-lg text-[11px] bg-white focus:outline-emerald-600"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Printable Official GST Invoice Area */}
            <div className="border-2 border-slate-900 rounded-2xl p-5 space-y-4 text-xs">
              <div className="flex flex-wrap justify-between items-start gap-4 border-b-2 border-slate-900 pb-4">
                <div className="flex items-center gap-3">
                  <BalajiLogo />
                  <div>
                    <h2 className="text-lg font-black text-slate-900">
                      BALAJI ELECTRICALS
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      7/149, Main Road (NH-44 Salem - Namakkal Bye-Pass)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Kalangani, Namakkal - 637014, Tamil Nadu
                    </p>
                    <p className="text-[11px] font-bold text-red-600 mt-0.5">
                      GSTIN: 33BIBPR8021G1ZH | Mob: 94421 90934, 97897 76313
                    </p>
                  </div>
                </div>

                <div className="text-right font-mono">
                  <span className={`px-2 py-0.5 font-bold text-[10px] rounded ${
                    placedOrder?.status === 'CANCELLED'
                      ? 'bg-rose-700 text-white'
                      : unlocked
                        ? 'bg-slate-900 text-white'
                        : 'bg-amber-100 text-amber-900'
                  }`}>
                    {placedOrder?.status === 'CANCELLED'
                      ? 'CANCELLED'
                      : unlocked
                        ? 'TAX INVOICE'
                        : 'ORDER ESTIMATE'}
                  </span>
                  <div className="font-bold text-slate-900 mt-1">{displayOrderNum}</div>
                  {placedOrder && placedOrder.invoiceNumber && placedOrder.orderRef && (
                    <div className="text-[10px] text-slate-400">Ref: {placedOrder.orderRef}</div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    Date: {placedOrder?.invoiceDate
                      ? formatInvoiceDate(placedOrder.invoiceDate)
                      : placedOrder
                        ? 'Pending verification'
                        : new Date().toLocaleDateString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Billed To Row */}
              <div className="flex flex-wrap justify-between bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px]">
                <div>
                  <strong>Billed To:</strong>{' '}
                  {buyerDetails.name || 'Walk-in / Site Customer'}{' '}
                  {buyerDetails.phone && `(${buyerDetails.phone})`}
                </div>
                <div>
                  <strong>Buyer GSTIN:</strong>{' '}
                  <span className="font-mono">
                    {buyerDetails.gstin || 'Unregistered Consumer'}
                  </span>
                </div>
              </div>

              {/* Line Items Table */}
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-500 uppercase text-[10px]">
                    <th className="py-1.5">Description</th>
                    <th className="py-1.5 text-center">Qty</th>
                    <th className="py-1.5 text-right">Unit Rate</th>
                    <th className="py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {((pricing && pricing.lines) || []).map((line) => (
                    <tr key={line.productId}>
                      <td className="py-2 font-semibold text-slate-900">{line.name}</td>
                      <td className="py-2 text-center font-mono">{line.qty}</td>
                      <td className="py-2 text-right font-mono">₹{fmt(line.unitPrice)}</td>
                      <td className="py-2 text-right font-mono font-bold">₹{fmt(line.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Tax Breakdown & UPI QR */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t-2 border-slate-900 items-center">
                {paid ? (
                  <div className="flex items-center gap-3 bg-emerald-50 p-3.5 rounded-xl border-2 border-emerald-400 shadow-xs">
                    <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <div className="space-y-0.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-extrabold text-[9px] uppercase tracking-wider inline-block">
                        Payment Done ✅
                      </span>
                      <div className="font-black text-emerald-950 text-xs">
                        ₹{fmt(cartMetrics.grandTotal)} Paid &amp; Verified
                      </div>
                      {placedOrder.upiReference && (
                        <div className="font-mono text-[10px] text-emerald-800">
                          UTR: {placedOrder.upiReference}
                        </div>
                      )}
                      <div className="text-[10px] text-emerald-700 font-medium">
                        Official GST Paid Receipt
                      </div>
                    </div>
                  </div>
                ) : (placedOrder?.paymentMethod || buyerDetails.paymentMethod) === 'CASH_AT_STORE' ? (
                  <div className="flex items-center gap-3 bg-amber-50/80 p-3.5 rounded-xl border border-amber-200">
                    <div className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center flex-shrink-0 font-black text-sm">
                      ₹
                    </div>
                    <div className="space-y-0.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-amber-600 text-white font-bold text-[9px] uppercase inline-block">
                        Pay at Store / Cash
                      </span>
                      <div className="font-bold text-slate-900">
                        ₹{fmt(cartMetrics.grandTotal)} Payable on Collection
                      </div>
                      <div className="text-[10px] text-slate-600">
                        {unlocked
                          ? `Confirmed — Invoice #${placedOrder.invoiceNumber}`
                          : 'Official GST bill issued when store confirms order.'}
                      </div>
                    </div>
                  </div>
                ) : placedOrder && reported && !showQrOverride ? (
                  <div className="flex items-center gap-3 bg-amber-50/80 p-3.5 rounded-xl border border-amber-300">
                    <div className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center flex-shrink-0">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 text-[11px] flex-1">
                      <span className="px-2 py-0.5 rounded bg-amber-600 text-white font-bold text-[9px] uppercase inline-block">
                        Payment Submitted
                      </span>
                      <div className="font-bold text-slate-900">
                        ₹{fmt(cartMetrics.grandTotal)} • Being Verified by Team
                      </div>
                      {placedOrder.upiReference && (
                        <div className="font-mono text-[10px] text-slate-600">
                          UTR: {placedOrder.upiReference}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowQrOverride(true)}
                        className="text-[10px] text-red-600 font-bold hover:underline print:hidden"
                      >
                        Show QR again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => setIsZoomedQrOpen(true)}
                    className="flex items-start gap-3 bg-red-50/70 p-3 rounded-xl border border-red-200 cursor-pointer hover:border-red-400 hover:shadow-md transition group select-none"
                  >
                    <img
                      src={upiQrUrl}
                      alt="Balaji Electricals UPI QR"
                      className="w-24 h-24 rounded-lg border border-slate-300 bg-white p-1 group-hover:scale-105 transition-transform flex-shrink-0"
                    />
                    <div className="space-y-1 text-[11px] flex-1">
                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold text-[9px] uppercase">
                        Scan &amp; Pay via UPI
                      </span>
                      <div className="font-bold text-slate-900">BALAJI ELECTRICALS</div>
                      <div className="font-mono text-slate-700">
                        praveenonline17@okicici
                      </div>
                      <div className="text-[10px] text-slate-500">
                        GPay • PhonePe • Paytm
                      </div>
                      {placedOrder && placedOrder.status !== 'CANCELLED' && (
                        <div className="space-y-1.5 pt-1 print:hidden" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={12}
                            placeholder="Enter 12-digit UTR *"
                            value={upiRefInput}
                            onChange={(e) => handleUtrChange(e.target.value)}
                            className="w-full py-1 px-2 border border-slate-300 rounded-lg text-[11px] font-mono bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                          <p className="text-[10px] text-slate-500 leading-snug">
                            Find it in your UPI app under Transaction details &rarr; UPI transaction ID / UTR (12 digits).
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={reportingPayment || !isValidUtr}
                              onClick={handleReportPayment}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-[10px] shadow-xs"
                            >
                              {reportingPayment ? 'Submitting…' : "I've Paid via UPI"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsZoomedQrOpen(true)}
                              className="text-[10px] text-red-600 font-extrabold hover:underline"
                            >
                              Zoom QR →
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-1 text-right font-mono">
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Subtotal:</span>
                    <span>₹{fmt(cartMetrics.taxableValue)}</span>
                  </div>
                  {cartMetrics.couponDiscount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon ({pricing.couponCode}):</span>
                      <span>-₹{fmt(cartMetrics.couponDiscount)}</span>
                    </div>
                  )}
                  {cartMetrics.igst > 0 ? (
                    <div className="flex justify-between text-slate-600">
                      <span>IGST ({fmt(pricing.gstRate)}%):</span>
                      <span>₹{fmt(cartMetrics.igst)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST ({fmt(Number(pricing && pricing.gstRate) / 2)}%):</span>
                        <span>₹{fmt(cartMetrics.cgst)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>SGST ({fmt(Number(pricing && pricing.gstRate) / 2)}%):</span>
                        <span>₹{fmt(cartMetrics.sgst)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-base font-black text-slate-900 border-t border-slate-300 pt-1.5">
                    <span>Net Payable:</span>
                    <span className="text-red-600">
                      ₹{fmt(cartMetrics.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {placeError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold space-y-2 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{placeError}</span>
                  {recentOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsInvoiceModalOpen(false);
                        openMyOrders();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px] whitespace-nowrap"
                    >
                      Manage Open Orders &rarr;
                    </button>
                  )}
                </div>
                {recentOrders.length === 0 && placeErrorCode === 'TOO_MANY_OPEN_ORDERS' && (
                  <p className="text-[11px] font-normal text-rose-700">
                    Can&apos;t see your orders here? Message the store on WhatsApp with your order reference, or try again in 30 minutes. Unpaid orders cancel automatically.
                  </p>
                )}
              </div>
            )}
            {!placedOrder && (
              <p className="text-[11px] text-slate-500 print:hidden">
                This is a draft. “Place Order &amp; Proceed to Pay” saves your order and reserves an order reference; the official GST invoice number unlocks once payment is verified (or confirmed for Cash at Store).
              </p>
            )}

            {placedOrder && !unlocked && (
              <div
                className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs print:hidden ${
                  placedOrder.status === 'CANCELLED'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {placedOrder.status === 'CANCELLED' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  )}
                  <span>
                    {placedOrder.status === 'CANCELLED'
                      ? `Order ${placedOrder.orderRef} was cancelled.`
                      : reported
                        ? `Payment is being verified by our team. (Order ${placedOrder.orderRef} • UTR: ${placedOrder.upiReference})`
                        : placedOrder.paymentMethod === 'CASH_AT_STORE'
                          ? `Order ${placedOrder.orderRef} received. Pay at store / on delivery.`
                          : `Order ${placedOrder.orderRef} received. Awaiting your UPI payment.`}
                  </span>
                </div>
              </div>
            )}

            {placedOrder && unlocked && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>
                    {paid
                      ? `Payment verified. Invoice #${placedOrder.invoiceNumber}`
                      : `Order confirmed! Invoice #${placedOrder.invoiceNumber} (Pay on collection)`}{' '}
                    {placedOrder.whatsappOptIn
                      ? `• WhatsApp updates sent to +91 ${placedOrder.whatsappPhone || placedOrder.buyer.phone}.`
                      : ''}
                  </span>
                </div>
                <a
                  href={api.getInvoicePdfUrl(placedOrder.id, placedOrder.publicToken)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <FileText className="w-3.5 h-3.5" /> Download PDF Invoice
                </a>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-wrap gap-2.5 justify-end print:hidden">
              {!placedOrder && (
                <button
                  onClick={handlePlaceOrder}
                  disabled={placing || !quote || quoteLoading}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs"
                >
                  {placing
                    ? 'Placing Order…'
                    : buyerDetails.paymentMethod === 'CASH_AT_STORE'
                      ? 'Place Cash Order'
                      : 'Place Order & Pay via UPI'}
                </button>
              )}
              {placedOrder && unlocked ? (
                <a
                  href={api.getInvoicePdfUrl(placedOrder.id, placedOrder.publicToken)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow"
                >
                  <FileText className="w-4 h-4" /> Download Official GST PDF
                </a>
              ) : placedOrder ? (
                <button
                  type="button"
                  disabled
                  className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-500 font-bold text-xs flex items-center gap-1.5 cursor-not-allowed"
                >
                  <FileText className="w-4 h-4" /> Invoice unlocks after payment is verified
                </button>
              ) : null}
              <button
                onClick={() => window.print()}
                disabled={!unlocked}
                title={unlocked ? 'Print / Save PDF Invoice' : 'Unlocks after payment is verified'}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print / Save PDF Invoice
              </button>
              {placedOrder ? (
                <a
                  href={`https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    `Hello Balaji Electricals, I have placed Order ${displayOrderNum} for ₹${fmt(
                      placedOrder.pricing.grandTotal
                    )}.\nCustomer: ${placedOrder.buyer.name} (${placedOrder.buyer.phone})\nPlease confirm my order & send updates here!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow"
                >
                  <MessageCircle className="w-4 h-4" />{' '}
                  {unlocked ? 'Connect on WhatsApp (Get Updates & Invoice)' : 'Get Updates on WhatsApp'}
                </a>
              ) : (
                <button
                  onClick={sendWhatsAppOrder}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Confirm Order on WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= ZOOMED UPI QR CODE MODAL ================= */}
      {isZoomedQrOpen && (
        <div
          className="fixed inset-0 z-60 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden animate-in fade-in duration-200"
          onClick={() => setIsZoomedQrOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full shadow-2xl border border-slate-200 p-6 text-center space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              onClick={() => setIsZoomedQrOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            {paid ? (
              <div className="space-y-3 py-4">
                <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px] uppercase tracking-wider inline-block">
                  Payment Done ✅
                </span>
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  Payment Verified!
                </h3>
                <p className="text-xs text-slate-600">
                  ₹{fmt(cartMetrics.grandTotal)} received for Invoice{' '}
                  <span className="font-mono font-bold">{placedOrder.invoiceNumber || placedOrder.orderRef}</span>.
                </p>
                {placedOrder.upiReference && (
                  <div className="text-xs font-mono bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3 text-emerald-800">
                    UPI UTR: {placedOrder.upiReference}
                  </div>
                )}
              </div>
            ) : placedOrder && reported && !showQrOverride ? (
              <div className="space-y-3 py-3">
                <div className="w-20 h-20 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
                  <Clock className="w-12 h-12" />
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[10px] uppercase tracking-wider inline-block">
                  Payment Submitted
                </span>
                <h3 className="text-lg font-black text-slate-900 tracking-tight">
                  Verification In Progress
                </h3>
                <p className="text-xs text-slate-600">
                  Our team is verifying your ₹{fmt(cartMetrics.grandTotal)} UPI transfer for{' '}
                  <span className="font-mono font-bold">{placedOrder.orderRef}</span>.
                </p>
                {placedOrder.upiReference && (
                  <div className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-slate-700">
                    UTR: {placedOrder.upiReference}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowQrOverride(true)}
                  className="text-xs text-red-600 font-bold hover:underline"
                >
                  Need to scan QR again?
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-extrabold text-[10px] uppercase tracking-wider border border-red-200 inline-block">
                    Instant UPI Payment
                  </span>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    BALAJI ELECTRICALS
                  </h3>
                  <p className="text-xs text-slate-500">
                    Scan with any UPI app on your phone
                  </p>
                </div>

                {/* High-Resolution QR Code */}
                <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-inner inline-block">
                  <img
                    src={upiQrZoomedUrl}
                    alt="Balaji Electricals Large UPI QR Code"
                    className="w-64 h-64 mx-auto rounded-xl"
                  />
                </div>

                {/* Payment Summary */}
                <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Net Payable:</span>
                    <span className="text-lg font-black text-red-600 font-mono">
                      ₹{fmt(cartMetrics.grandTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-200">
                    <span className="text-slate-500 font-medium">UPI ID:</span>
                    <span className="font-mono font-bold text-slate-800 select-all">
                      praveenonline17@okicici
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium text-center pt-0.5">
                    Supported: Google Pay • PhonePe • Paytm • BHIM • CRED
                  </div>
                </div>

                {/* Customer Confirmation after UPI Pay */}
                {placedOrder && placedOrder.status !== 'CANCELLED' ? (
                  <div className="space-y-2 pt-1">
                    <div className="text-left">
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        12-Digit UPI UTR / Reference No. *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        placeholder="e.g. 412345678901"
                        value={upiRefInput}
                        onChange={(e) => handleUtrChange(e.target.value)}
                        className="w-full py-2 px-3 border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <div className="text-[10px] text-slate-400 mt-1">
                        {upiRefInput.length}/12 digits entered
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                        Find it in your UPI app under Transaction details &rarr; UPI transaction ID / UTR (12 digits).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={reportingPayment || !isValidUtr}
                      onClick={handleReportPayment}
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{reportingPayment ? 'Submitting UTR…' : "I've Paid via UPI (Done)"}</span>
                    </button>
                  </div>
                ) : placedOrder ? (
                  <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5 font-medium">
                    This order has been cancelled.
                  </p>
                ) : (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-medium">
                    Click <strong>&ldquo;Place Order &amp; Pay via UPI&rdquo;</strong> first to reserve your order reference &amp; submit your 12-digit UTR.
                  </p>
                )}
              </>
            )}

            {/* Close / Back to Invoice Action */}
            <button
              onClick={() => setIsZoomedQrOpen(false)}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition"
            >
              Close / Back to Invoice
            </button>
          </div>
        </div>
      )}

      {/* ================= MY RECENT ORDERS MODAL ================= */}
      {isMyOrdersOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:hidden"
          onClick={() => setIsMyOrdersOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">My Recent Orders</h3>
                <p className="text-[11px] text-slate-500">
                  Complete UPI payment, download GST invoices, or cancel unpaid orders from this device.
                </p>
              </div>
              <button
                onClick={() => setIsMyOrdersOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {myOrdersLoading ? (
              <div className="py-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-red-600" />
                <span>Checking live order statuses…</span>
              </div>
            ) : myOrdersData.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 space-y-2">
                <Package className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-700">No recent orders found on this browser.</p>
                <p className="text-[11px]">
                  If you placed an order on another device, contact store desk at 94421 90934 to cancel or check status.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myOrdersData.map((ord) => {
                  const isPaid = ord.paymentStatus === 'PAID';
                  const isUnlocked = isPaid || ord.status === 'CONFIRMED';
                  const canCancel = ord.status === 'PLACED' && ord.paymentStatus === 'PENDING' && !ord.paymentReportedAt;
                  const paymentReportedPending =
                    ord.status === 'PLACED' && ord.paymentStatus === 'PENDING' && Boolean(ord.paymentReportedAt);
                  return (
                    <div key={ord.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-black text-slate-900">
                            {ord.invoiceNumber || ord.orderRef}
                          </div>
                          {ord.invoiceNumber && (
                            <div className="text-[10px] font-mono text-slate-500">Ref: {ord.orderRef}</div>
                          )}
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {ord.paymentMethod === 'CASH_AT_STORE' ? 'Pay at Store / Cash' : 'UPI'} •{' '}
                            {ord.pricing?.lines?.length || 0} item(s)
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-slate-900">₹{fmt(ord.pricing?.grandTotal)}</div>
                          <div className="flex items-center justify-end gap-1 mt-1">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              ord.status === 'CANCELLED'
                                ? 'bg-rose-100 text-rose-700'
                                : ord.status === 'CONFIRMED' || ord.status === 'DELIVERED'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}>
                              {ord.status}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              isPaid ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {ord.paymentStatus}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleResumeOrder(ord)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                        >
                          {canCancel && ord.paymentMethod === 'UPI' && !ord.paymentReportedAt
                            ? 'Pay via UPI / Enter UTR'
                            : 'View Order'}
                        </button>
                        {isUnlocked && (
                          <a
                            href={api.getInvoicePdfUrl(ord.id, ord.publicToken)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" /> GST Invoice PDF
                          </a>
                        )}
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={cancellingOrderId === ord.id}
                            onClick={() => handleCustomerCancelOrder(ord)}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] ml-auto"
                          >
                            {cancellingOrderId === ord.id ? 'Cancelling…' : 'Cancel Order'}
                          </button>
                        ) : paymentReportedPending ? (
                          <span className="text-[11px] font-semibold text-amber-800 ml-auto inline-flex items-center gap-1.5">
                            <span>Payment under verification.</span>
                            <a
                              href={`https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                                `Hello Balaji Electricals, I need help regarding order ${ord.orderRef} (UTR ${ord.upiReference || 'reported'}).`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="underline font-bold text-emerald-700 hover:text-emerald-800"
                            >
                              Contact store
                            </a>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= FOOTER ================= */}
      <footer className="w-full bg-slate-950 text-slate-400 text-xs border-t border-slate-800 mt-auto print:hidden">
        <div className={`${CONTAINER_CLASS} py-10 grid grid-cols-1 md:grid-cols-4 gap-8`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BalajiLogo />
              <span className="text-white font-black text-base">
                BALAJI ELECTRICALS
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Powering Homes, Farms &amp; Industries with Trusted Electricals. Authorized retailer &amp; wholesaler at Kalangani, Namakkal.
            </p>
            <div className="font-mono text-[11px] text-slate-300">
              GSTIN: <strong>33BIBPR8021G1ZH</strong>
            </div>
          </div>

          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-[11px] mb-3">
              Authorized Brands
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li>Finolex Cables &amp; Flame Guard Wires</li>
              <li>Schneider Electric MCBs &amp; Switchgear</li>
              <li>C.R.I. Agricultural &amp; Monoblock Pumps</li>
              <li>Finolex Heavy Duty PVC Conduits</li>
              <li>Legrand Modular Switches &amp; Sockets</li>
              <li>Philips LED Luminaires &amp; Crompton Fans</li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-[11px] mb-3">
              Delivery &amp; Payment
            </h4>
            <ul className="space-y-1.5 text-[11px]">
              <li className="text-emerald-400 font-semibold">
                Free Delivery &gt; ₹10,000 (Within 5 km)
              </li>
              <li>Same-Day Site Dispatch across Namakkal</li>
              <li>UPI ID: praveenonline17@okicici</li>
              <li>Mon–Sat: 9:00 AM – 9:00 PM | Sun: Half Day</li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold uppercase tracking-wider text-[11px] mb-3">
              Store Contact
            </h4>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              7/149, Main Road (NH-44 Salem - Namakkal Bye-Pass), Kalangani, Namakkal - 637014
            </p>
            <p className="mt-2 text-white font-mono font-bold">
              Ph: 94421 90934 / 97897 76313
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Email: praveensekarraj@gmail.com
            </p>
          </div>
        </div>
        <div className="border-t border-slate-900 py-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} Balaji Electricals, Kalangani, Namakkal. All rights reserved.
        </div>
      </footer>

      {/* ================= FLOATING ACTION BUTTON (FAB) CART ================= */}
      {cartMetrics.totalItems > 0 && (
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          aria-label={`View shopping cart with ${cartMetrics.totalItems} item${cartMetrics.totalItems === 1 ? '' : 's'}`}
          className={`fixed bottom-6 right-6 z-50 group flex items-center gap-3 bg-red-600 hover:bg-red-700 active:scale-95 text-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-full shadow-2xl hover:shadow-red-600/50 border-2 border-white backdrop-blur-xs transition-all duration-300 ease-out transform cursor-pointer print:hidden ${
            isCartOpen ? 'opacity-0 pointer-events-none scale-90 translate-y-4' : 'opacity-100 scale-100 translate-y-0'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-white group-hover:scale-110 transition-transform" />
            <span className="absolute -top-2.5 -right-2.5 bg-white text-red-600 text-[11px] font-black min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center shadow-md border border-red-200">
              {cartMetrics.totalItems}
            </span>
          </div>
          <div className="flex flex-col text-left leading-tight pr-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-100 hidden sm:block">
              Cart
            </span>
            <span className="text-xs sm:text-sm font-black text-white whitespace-nowrap">
              {cartMetrics.grandTotal > 0 ? `₹${fmt(cartMetrics.grandTotal)}` : 'View Cart'}
            </span>
          </div>
        </button>
      )}

      {/* ================= TOAST NOTIFICATIONS ================= */}
      <div className={`fixed ${cartMetrics.totalItems > 0 ? 'bottom-24' : 'bottom-5'} right-5 z-50 flex flex-col gap-2 pointer-events-none print:hidden transition-all duration-300`}>
        {toasts.map((t) => (
          <div
            key={t.id}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-2xl border border-slate-700 flex items-center gap-2 pointer-events-auto"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}