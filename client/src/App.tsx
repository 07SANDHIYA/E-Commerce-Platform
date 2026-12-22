import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, ChevronDown, Dumbbell, Headphones,
  Heart, House, Menu, Search, ShoppingBag, SlidersHorizontal, Smartphone,
  Sparkle, Sparkles, Star, Shirt,
} from 'lucide-react';
import { AuthDialog } from './AuthDialog';
import { ProductReviews } from './ProductReviews';

type Category = 'All' | 'Electronics' | 'Mobiles' | 'Fashion' | 'Home' | 'Beauty' | 'Books' | 'Sports';
type Product = {
  id: string; name: string; brand: string; category: Exclude<Category, 'All'>;
  price: number; oldPrice: number; rating: number; reviews: number;
  image: string; tag?: string; color: string; description?: string;
};
type AddressForm = { name: string; phone: string; line1: string; city: string; state: string; postalCode: string };
type MockPayment = 'upi' | 'wallet' | 'cod';
type SavedAddress = AddressForm & { id: string; label: string };
type OrderRecord = { id: string; createdAt: string; items: { productId: string; name: string; image: string; quantity: number; unitPrice: number }[]; subtotal: number; savings: number; delivery: number; payment: MockPayment; status: 'Placed' | 'Preparing' | 'On the way' | 'Delivered' };
type ProductApiResponse = { data: { id: string; name: string; description: string; brand: string; category: Exclude<Category, 'All'>; price: number; compareAtPrice: number; images: string[]; rating: number; reviewCount: number; stock: number }[] };
type CartSummary = { subtotal: number; savings: number; deliveryFee: number; total: number };
type WishlistApiData = { productIds: string[] };
type CartApiItem = { productId: string; quantity: number; unitPrice: number; compareAtPrice: number; stock: number; name: string; image: string; brand: string; inStock: boolean };
type CartApiData = { items: CartApiItem[]; summary: CartSummary };
type OrderApiData = { id: string; orderNumber: string; createdAt: string; items: { productId: string; name: string; image: string; quantity: number; unitPrice: number }[]; subtotal: number; savings: number; deliveryFee: number; paymentMethod: 'UPI_MOCK' | 'WALLET_MOCK' | 'COD'; status: string };

async function apiData<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}` },
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json() as { data?: T; error?: { message?: string } };
  if (!response.ok || body.data === undefined) {
    const error = new Error(body.error?.message ?? 'The request could not be completed.') as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return body.data;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch { return fallback; }
}
function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The current browser may block local storage. */ }
}
function readSessionToken() {
  try { return sessionStorage.getItem('morrow-session'); } catch { return null; }
}

const categories: { name: Category; icon: typeof Headphones }[] = [
  { name: 'All', icon: Sparkles }, { name: 'Electronics', icon: Headphones },
  { name: 'Mobiles', icon: Smartphone }, { name: 'Fashion', icon: Shirt },
  { name: 'Home', icon: House }, { name: 'Beauty', icon: Sparkle },
  { name: 'Books', icon: BookOpen }, { name: 'Sports', icon: Dumbbell },
];

const demoProducts: Product[] = [
  { id: '1', name: 'Studio Wireless Headphones', brand: 'SONORA', category: 'Electronics', price: 6499, oldPrice: 8999, rating: 4.8, reviews: 1240, image: 'photo-1505740420928-5e560c06d30e', tag: 'BESTSELLER', color: '#e8e4de' },
  { id: '2', name: 'Everyday Carry Backpack', brand: 'FORM & FIELD', category: 'Fashion', price: 3299, oldPrice: 4599, rating: 4.7, reviews: 856, image: 'photo-1553062407-98eeb64c6a62', tag: 'JUST IN', color: '#e8e9e4' },
  { id: '3', name: 'Ceramic Pour-over Set', brand: 'SUNDAY HOME', category: 'Home', price: 1899, oldPrice: 2499, rating: 4.9, reviews: 643, image: 'photo-1495474472287-4d71bcdd2085', color: '#e9e6df' },
  { id: '4', name: 'Botanical Skin Ritual Kit', brand: 'KINDRED SKIN', category: 'Beauty', price: 2199, oldPrice: 2999, rating: 4.6, reviews: 978, image: 'photo-1608248543803-ba4f8c70ae0b', tag: '20% OFF', color: '#e9e3df' },
  { id: '5', name: 'Everyday Analog Watch', brand: 'NORTH & CO.', category: 'Fashion', price: 4799, oldPrice: 6299, rating: 4.8, reviews: 532, image: 'photo-1523275335684-37898b6baf30', color: '#e8e5df' },
  { id: '6', name: 'Pocket Sound Speaker', brand: 'SONORA', category: 'Electronics', price: 2799, oldPrice: 3499, rating: 4.5, reviews: 1103, image: 'photo-1608043152269-423dbba4e7e1', color: '#e5e6e5' },
  { id: '7', name: 'The Art of Slow Living', brand: 'PAPER TRAIL', category: 'Books', price: 899, oldPrice: 1199, rating: 4.9, reviews: 214, image: 'photo-1544947950-fa07a98d237f', color: '#e7e4df' },
  { id: '8', name: 'Movement Yoga Mat', brand: 'DAYFORM', category: 'Sports', price: 1599, oldPrice: 2199, rating: 4.7, reviews: 386, image: 'photo-1592432678016-e910b452f9a2', color: '#e4e8e5' },
  { id: '9', name: 'Aura Smartphone 5G', brand: 'AURA', category: 'Mobiles', price: 24999, oldPrice: 28999, rating: 4.6, reviews: 764, image: 'photo-1511707171634-5f897ff02aa9', tag: 'NEW ARRIVAL', color: '#e6e6e8' },
];
const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`;
const imageUrl = (id: string, width = 640) => id.startsWith('http') ? id : `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=82`;

function App() {
  const [activeCategory, setActiveCategory] = useState<Category>('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('Featured');
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [wishlist, setWishlist] = useState<string[]>(() => readLocal<number[]>('morrow-wishlist', []).map(String));
  const [brand, setBrand] = useState('All brands');
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState(50000);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => readLocal<number[]>('morrow-recent', []).map(String));
  const [cartItems, setCartItems] = useState<Record<string, number>>({});
  const [serverCart, setServerCart] = useState<CartApiData | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPendingAuth, setCheckoutPendingAuth] = useState(false);
  const [accountPendingAuth, setAccountPendingAuth] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [address, setAddress] = useState<AddressForm>({ name: '', phone: '', line1: '', city: '', state: '', postalCode: '' });
  const [payment, setPayment] = useState<MockPayment>('upi');
  const [checkoutError, setCheckoutError] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(readSessionToken);
  const [accountDataReady, setAccountDataReady] = useState(() => !readSessionToken());
  const [savedOpen, setSavedOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'profile' | 'addresses' | 'orders' | 'saved'>('profile');
  const [profile, setProfile] = useState(() => readLocal('morrow-profile', { name: '', email: '', phone: '' }));
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => readLocal('morrow-addresses', []));
  const [orders, setOrders] = useState<OrderRecord[]>(() => readLocal('morrow-orders', []));
  const [addressLabel, setAddressLabel] = useState('Home');
  const [accountMessage, setAccountMessage] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/products?limit=100', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Catalog API is unavailable.');
        return await response.json() as ProductApiResponse;
      })
      .then((result) => {
        setProducts(result.data.map((item) => ({
          id: item.id, name: item.name, description: item.description, brand: item.brand,
          category: item.category, price: item.price, oldPrice: item.compareAtPrice,
          rating: item.rating, reviews: item.reviewCount, image: item.images[0] ?? '',
          color: '#e8e7e1',
        })));
        setCatalogMessage('');
      })
      .catch(() => { if (!controller.signal.aborted) setCatalogMessage('Showing the demo catalog while the API is offline.'); });
    return () => controller.abort();
  }, []);
  const cartCount = Object.values(cartItems).reduce((total, quantity) => total + quantity, 0);
  const cartProducts = products.filter((product) => cartItems[product.id]);
  const localSubtotal = cartProducts.reduce((total, product) => total + product.price * cartItems[product.id], 0);
  const localSavings = cartProducts.reduce((total, product) => total + (product.oldPrice - product.price) * cartItems[product.id], 0);
  const cartSubtotal = authToken && serverCart ? serverCart.summary.subtotal : localSubtotal;
  const cartSavings = authToken && serverCart ? serverCart.summary.savings : localSavings;
  const cartDelivery = authToken && serverCart ? serverCart.summary.deliveryFee : (localSubtotal === 0 || localSubtotal >= 999 ? 0 : 99);
  const cartUnitPrice = (id: string) => serverCart?.items.find((item) => item.productId === id)?.unitPrice ?? products.find((product) => product.id === id)?.price ?? 0;
  useEffect(() => { writeLocal('morrow-profile', profile); }, [profile]);
  useEffect(() => { writeLocal('morrow-addresses', savedAddresses); }, [savedAddresses]);
  useEffect(() => { writeLocal('morrow-orders', orders); }, [orders]);
  useEffect(() => { writeLocal('morrow-wishlist', wishlist); }, [wishlist]);
  useEffect(() => { writeLocal('morrow-recent', recentlyViewed); }, [recentlyViewed]);
  useEffect(() => {
    try {
      if (authToken) sessionStorage.setItem('morrow-session', authToken);
      else sessionStorage.removeItem('morrow-session');
    } catch { /* The current browser may block session storage. */ }
    if (!authToken) {
      setAccountDataReady(true);
      return;
    }
    setAccountDataReady(false);
    const controller = new AbortController();
    const requestOptions = { signal: controller.signal };
    const loadAccount = async () => {
      try {
        const user = await apiData<{ name: string; email: string; phone: string }>('/api/auth/me', authToken, requestOptions);
        setProfile(user);
        let remoteCart = await apiData<CartApiData>('/api/cart', authToken, requestOptions);
        const guestItems = Object.entries(cartItems).filter(([productId]) => /^[a-f\d]{24}$/i.test(productId));
        for (const [productId, quantity] of guestItems) {
          try {
            await apiData('/api/cart/items', authToken, { ...requestOptions, method: 'POST', body: JSON.stringify({ productId, quantity }) });
          } catch (error) {
            if (!controller.signal.aborted) setNotice(error instanceof Error ? error.message : 'A guest bag item could not be merged.');
          }
        }
        if (guestItems.length) remoteCart = await apiData<CartApiData>('/api/cart', authToken, requestOptions);
        setServerCart(remoteCart);
        setCartItems(Object.fromEntries(remoteCart.items.map((item) => [item.productId, item.quantity])));

        const [addresses, remoteOrders, remoteWishlist] = await Promise.all([
          apiData<(AddressForm & { id?: string; _id?: string; label: string })[]>('/api/addresses', authToken, requestOptions),
          apiData<OrderApiData[]>('/api/orders', authToken, requestOptions),
          apiData<WishlistApiData>('/api/wishlist', authToken, requestOptions),
        ]);
        if (controller.signal.aborted) return;
        setSavedAddresses(addresses.map((item) => ({ id: item.id ?? item._id ?? '', label: item.label, name: item.name, phone: item.phone, line1: item.line1, city: item.city, state: item.state, postalCode: item.postalCode })));
        setOrders(remoteOrders.map((order) => ({
          id: order.orderNumber, createdAt: order.createdAt, items: order.items,
          subtotal: order.subtotal, savings: order.savings, delivery: order.deliveryFee,
          payment: order.paymentMethod === 'UPI_MOCK' ? 'upi' : order.paymentMethod === 'WALLET_MOCK' ? 'wallet' : 'cod',
          status: order.status === 'DELIVERED' ? 'Delivered' : order.status === 'ON_THE_WAY' ? 'On the way' : order.status === 'PREPARING' ? 'Preparing' : 'Placed',
        })));
        let savedIds = remoteWishlist.productIds;
        const guestSavedIds = wishlist.filter((id) => /^[a-f\d]{24}$/i.test(id) && !savedIds.includes(id));
        for (const id of guestSavedIds) await apiData<void>(`/api/wishlist/${id}`, authToken, { ...requestOptions, method: 'POST' });
        if (guestSavedIds.length) savedIds = (await apiData<WishlistApiData>('/api/wishlist', authToken, requestOptions)).productIds;
        setWishlist(savedIds);
        setAccountDataReady(true);
        if (checkoutPendingAuth) {
          setCheckoutPendingAuth(false);
          setCheckoutOpen(true);
        } else if (accountPendingAuth) {
          setAccountPendingAuth(false);
          setAccountOpen(true);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error && typeof error === 'object' && 'status' in error && error.status === 401) {
          signOut();
          setAuthOpen(true);
        } else {
          setAccountDataReady(true);
          setAccountPendingAuth(false);
          setAccountMessage(error instanceof Error ? error.message : 'Could not load account data.');
          setNotice(error instanceof Error ? error.message : 'Could not load account data.');
          if (checkoutPendingAuth) {
            setCheckoutPendingAuth(false);
            setNotice('Your account bag could not be loaded. Please open checkout again.');
          }
        }
      }
    };
    void loadAccount();
    return () => controller.abort();
  }, [authToken]);
  const visibleProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = products.filter((product) =>
      (activeCategory === 'All' || product.category === activeCategory) &&
      (brand === 'All brands' || product.brand === brand) &&
      product.rating >= minRating && product.price <= maxPrice &&
      (!normalized || `${product.name} ${product.brand} ${product.category}`.toLowerCase().includes(normalized)),
    );
    if (sort === 'Price: low to high') return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === 'Top rated') return [...filtered].sort((a, b) => b.rating - a.rating);
    return filtered;
  }, [activeCategory, brand, minRating, maxPrice, products, query, sort]);
  const toggleWish = (id: string) => {
    if (!authToken) {
      setWishlist((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
      return;
    }
    const remove = wishlist.includes(id);
    void apiData<void>(`/api/wishlist/${id}`, authToken, { method: remove ? 'DELETE' : 'POST' })
      .then(() => apiData<WishlistApiData>('/api/wishlist', authToken))
      .then((result) => setWishlist(result.productIds))
      .catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Saved finds could not be updated.'));
  };
  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^[6-9]\d{9}$/.test(address.phone)) {
      setCheckoutError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(address.postalCode)) {
      setCheckoutError('Enter a valid 6-digit PIN code.');
      return;
    }
    if (!authToken) {
      setCheckoutError('Sign in before placing this order.');
      setCheckoutOpen(false);
      setAuthOpen(true);
      return;
    }
    setCheckoutError('');
    setPlacingOrder(true);
    try {
      const order = await apiData<OrderApiData>('/api/orders', authToken, {
        method: 'POST',
        body: JSON.stringify({
          items: Object.entries(cartItems).map(([productId, quantity]) => ({ productId, quantity })),
          address,
          paymentMethod: payment === 'upi' ? 'UPI_MOCK' : payment === 'wallet' ? 'WALLET_MOCK' : 'COD',
        }),
      });
      setProfile((current) => ({ ...current, name: address.name, phone: address.phone }));
      setOrderNumber(order.orderNumber);
      setOrders((current) => [{
        id: order.orderNumber, createdAt: order.createdAt, items: order.items,
        subtotal: order.subtotal, savings: order.savings, delivery: order.deliveryFee,
        payment, status: 'Placed',
      }, ...current]);
      setCartItems({});
      setServerCart({ items: [], summary: { subtotal: 0, savings: 0, deliveryFee: 0, total: 0 } });
    } catch (error) {
      if (error && typeof error === 'object' && 'status' in error && error.status === 401) {
        signOut();
        setCheckoutPendingAuth(true);
        setAuthOpen(true);
        setCheckoutOpen(false);
      }
      setCheckoutError(error instanceof Error ? error.message : 'Could not place this demo order.');
    } finally {
      setPlacingOrder(false);
    }
  };
  const saveAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authToken) {
      setAccountMessage('Sign in to save delivery addresses.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(address.phone) || !/^\d{6}$/.test(address.postalCode)) {
      setAccountMessage('Please check the 10-digit mobile number and 6-digit PIN code.');
      return;
    }
    try {
      const result = await apiData<AddressForm & { id?: string; _id?: string; label: string }>('/api/addresses', authToken, { method: 'POST', body: JSON.stringify({ ...address, label: addressLabel }) });
      const saved = { ...address, id: result.id ?? result._id ?? crypto.randomUUID(), label: result.label };
      setSavedAddresses((current) => [saved, ...current]);
      setAddress({ name: '', phone: '', line1: '', city: '', state: '', postalCode: '' });
      setAccountMessage('Address saved.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Address could not be saved.');
    }
  };
  const removeAddress = async (id: string) => {
    if (!authToken) return;
    try {
      await apiData<void>(`/api/addresses/${id}`, authToken, { method: 'DELETE' });
      setSavedAddresses((current) => current.filter((item) => item.id !== id));
      setAccountMessage('Address removed.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Address could not be removed.');
    }
  };
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!authToken) return;
    setAccountMessage('Saving profile…');
    try {
      const response = await fetch('/api/auth/me', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ name: profile.name, phone: profile.phone }),
      });
      const result = await response.json() as { data?: { name: string; email: string; phone: string }; error?: { message?: string } };
      if (!response.ok || !result.data) throw new Error(result.error?.message ?? 'Profile could not be saved.');
      setProfile({ name: result.data.name, email: result.data.email, phone: result.data.phone });
      setAccountMessage('Profile updated.');
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Profile could not be saved.');
    }
  };
  const completeAuthentication = (token: string, user: { name: string; email: string; phone: string }) => {
    setAuthToken(token);
    setAccountDataReady(false);
    setProfile({ name: user.name, email: user.email, phone: user.phone });
    setAuthOpen(false);
    setAccountOpen(false);
    setAccountPendingAuth(!checkoutPendingAuth);
    setAccountTab('profile');
  };
  const openAccount = () => {
    if (!authToken) { setAuthOpen(true); return; }
    if (!accountDataReady) { setNotice('Loading your account…'); return; }
    setAccountOpen(true);
    setAccountTab('profile');
  };
  const signOut = () => {
    setAuthToken(null);
    setAccountOpen(false);
    setSavedAddresses([]);
    setOrders([]);
    setCartItems({});
    setServerCart(null);
    setProfile({ name: '', email: '', phone: '' });
    setAccountMessage('');
  };
  const openProduct = (product: Product) => {
    setSelectedProduct(product);
    setRecentlyViewed((current) => [product.id, ...current.filter((id) => id !== product.id)].slice(0, 4));
  };
  const relatedProducts = selectedProduct
    ? products.filter((product) => product.category === selectedProduct.category && product.id !== selectedProduct.id).slice(0, 3)
    : [];
  const refreshServerCart = async (token: string) => {
    const cart = await apiData<CartApiData>('/api/cart', token);
    setServerCart(cart);
    setCartItems(Object.fromEntries(cart.items.map((item) => [item.productId, item.quantity])));
  };
  const addToCart = (id: string) => {
    if (!authToken) {
      setCartItems((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
      return;
    }
    void apiData('/api/cart/items', authToken, { method: 'POST', body: JSON.stringify({ productId: id, quantity: 1 }) })
      .then(() => refreshServerCart(authToken))
      .then(() => setNotice('Added to your account bag.'))
      .catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Could not update your bag.'));
  };
  const updateCartQuantity = (id: string, quantity: number) => {
    if (!authToken) {
      setCartItems((current) => {
        const next = { ...current };
        if (quantity <= 0) delete next[id]; else next[id] = quantity;
        return next;
      });
      return;
    }
    const request = quantity <= 0
      ? apiData<void>(`/api/cart/items/${id}`, authToken, { method: 'DELETE' })
      : apiData(`/api/cart/items/${id}`, authToken, { method: 'PATCH', body: JSON.stringify({ quantity }) });
    void request.then(() => refreshServerCart(authToken)).catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Could not update your bag.'));
  };

  return <div className="site-shell">
    <div className="announcement"><span className="announcement-spark">✳</span> A little something extra: free shipping on your first order <span className="announcement-link">Discover more <ArrowRight size={13} /></span></div>
    <header className="main-header">
      <button className="icon-button mobile-menu" onClick={openAccount} aria-label="Open account"><Menu size={21} /></button>
      <a className="wordmark" href="#top" aria-label="Morrow home">morrow<span>.</span></a>
      <nav className="main-nav" aria-label="Main navigation"><a className="nav-active" href="#shop">Shop</a><a href="#shop" onClick={() => setActiveCategory('Fashion')}>New arrivals</a><a href="#edit">The edit</a><a href="#story">Our story</a></nav>
      <form className="search-box" onSubmit={(event) => { event.preventDefault(); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); }}><Search size={17} strokeWidth={1.8} /><input aria-label="Search products" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search for something lovely..." /><kbd>⌘ K</kbd></form>
      <div className="header-actions"><button className="icon-button account-button" onClick={openAccount} aria-label="Open profile"><span className="avatar">{profile.name ? profile.name[0].toUpperCase() : 'S'}</span></button><button className="icon-button heart-button" onClick={() => setSavedOpen(true)} aria-label={`Wishlist, ${wishlist.length} saved`}><Heart size={20} strokeWidth={1.7} />{wishlist.length > 0 && <span className="action-count">{wishlist.length}</span>}</button><button className="bag-button" onClick={() => setCartOpen(true)} aria-label={`Shopping bag, ${cartCount} items`}><ShoppingBag size={19} strokeWidth={1.7} /><span>Bag</span><b>{cartCount}</b></button></div>
    </header>
    {catalogMessage && <div className="catalog-status" role="status">{catalogMessage}</div>}
    <main id="top">
      <section className="hero-wrap" aria-label="Featured collection"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> GOOD THINGS, FOUND</div><h1>Make room<br />for <em>better.</em></h1><p>Thoughtful finds for the everyday.<br />A little more joy in the things you choose.</p><a className="primary-cta" href="#shop">Explore the collection <ArrowRight size={16} /></a><div className="hero-note"><div className="note-avatars"><span>R</span><span>A</span><span>M</span></div><div><strong>Loved by 12,000+ happy homes</strong><small>Thoughtfully picked. Happily kept.</small></div></div></div><div className="hero-image" role="img" aria-label="Warm, sunlit modern living room with considered home objects"><div className="image-caption"><span className="caption-line" /><span>THE SUNDAY EDIT</span><span>01 / 04</span></div><div className="hero-product-card"><div className="mini-product-img" /><div><small>THE SUNDAY HOME</small><strong>Quiet mornings set</strong><span>{formatPrice(3299)} <del>{formatPrice(4299)}</del></span></div><button aria-label="View Quiet mornings set"><ArrowUpRight size={17} /></button></div></div><div className="hero-index"><span>01</span><i /><span>04</span></div></section>
      <section className="perks-strip" aria-label="Shopping benefits"><div><span className="perk-icon">✳</span><span><strong>Good quality, always</strong><small>Picked with a little extra care</small></span></div><div><span className="perk-icon">↗</span><span><strong>Easy, breezy returns</strong><small>30 days to change your mind</small></span></div><div><span className="perk-icon">♡</span><span><strong>Free shipping, on us</strong><small>On orders above ₹999</small></span></div><div className="perks-aside">GOOD FINDS. GOOD FEELING.</div></section>
      <section className="category-section" id="edit"><div className="section-heading category-heading"><div><div className="eyebrow">A LITTLE BIT OF EVERYTHING</div><h2>Find your <em>kind</em> of good.</h2></div><a className="text-link" href="#shop">Explore all categories <ArrowRight size={15} /></a></div><div className="category-grid">{categories.slice(1).map(({ name, icon: Icon }, index) => <button key={name} className={`category-card category-tone-${index + 1}`} onClick={() => { setActiveCategory(name); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); }}><span className="category-icon"><Icon size={19} strokeWidth={1.6} /></span><span className="category-name">{name}</span><ArrowUpRight className="category-arrow" size={16} /></button>)}</div></section>
      <section className="products-section" id="shop"><div className="section-heading products-heading"><div><div className="eyebrow">PICKED FOR YOUR EVERYDAY</div><h2>Good things, <em>right now.</em></h2></div><button className="view-all" onClick={() => { setActiveCategory('All'); setQuery(''); setBrand('All brands'); setMinRating(0); setMaxPrice(50000); }}>View all finds <ArrowRight size={15} /></button></div><div className="shop-toolbar"><div className="category-tabs" aria-label="Filter by category">{categories.map(({ name }) => <button key={name} className={activeCategory === name ? 'tab-active' : ''} onClick={() => setActiveCategory(name)}>{name}</button>)}</div><div className="shop-filters"><label className="sort-select"><select aria-label="Filter by brand" value={brand} onChange={(event) => setBrand(event.target.value)}><option>All brands</option>{[...new Set(products.map((product) => product.brand))].map((name) => <option key={name}>{name}</option>)}</select><ChevronDown size={13} /></label><label className="sort-select rating-filter"><Star size={13} /><select aria-label="Minimum rating" value={minRating} onChange={(event) => setMinRating(Number(event.target.value))}><option value={0}>Any rating</option><option value={4}>4+ stars</option><option value={4.5}>4.5+ stars</option><option value={4.8}>4.8+ stars</option></select><ChevronDown size={13} /></label><label className="sort-select price-filter"><select aria-label="Maximum price" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))}><option value={50000}>Any price</option><option value={1000}>Under ₹1,000</option><option value={2500}>Under ₹2,500</option><option value={5000}>Under ₹5,000</option><option value={10000}>Under ₹10,000</option></select><ChevronDown size={13} /></label><label className="sort-select sort-control"><SlidersHorizontal size={14} /><select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}><option>Featured</option><option>Price: low to high</option><option>Top rated</option></select><ChevronDown size={13} /></label></div></div>
        {visibleProducts.length > 0 ? <div className="product-grid">{visibleProducts.slice(0, 8).map((product) => <article className="product-card" key={product.id}><div className="product-image-wrap" style={{ backgroundColor: product.color }}><button className="product-image-button" onClick={() => openProduct(product)} aria-label={`View ${product.name}`}><img src={imageUrl(product.image)} alt={product.name} loading="lazy" /></button>{product.tag && <span className="product-tag">{product.tag}</span>}<button className={`wishlist-button ${wishlist.includes(product.id) ? 'wish-active' : ''}`} onClick={() => toggleWish(product.id)} aria-label={`${wishlist.includes(product.id) ? 'Remove' : 'Add'} ${product.name} ${wishlist.includes(product.id) ? 'from' : 'to'} wishlist`}><Heart size={17} fill={wishlist.includes(product.id) ? 'currentColor' : 'none'} /></button><button className="quick-add" onClick={() => openProduct(product)} aria-label={`Quick view ${product.name}`}><span>Quick view</span><ArrowUpRight size={14} /></button></div><button className="product-name-button" onClick={() => openProduct(product)}><div className="product-meta"><span className="product-brand">{product.brand}</span><div className="product-rating"><Star size={12} fill="currentColor" /> {product.rating} <span>({product.reviews.toLocaleString('en-IN')})</span></div></div><h3>{product.name}</h3></button><div className="product-price"><strong>{formatPrice(product.price)}</strong><del>{formatPrice(product.oldPrice)}</del><span>{Math.round((1 - product.price / product.oldPrice) * 100)}% off</span></div></article>)}</div> : <div className="empty-state"><Search size={23} /><strong>No finds just yet</strong><span>Try a different search or category.</span><button onClick={() => { setQuery(''); setActiveCategory('All'); setBrand('All brands'); setMinRating(0); setMaxPrice(50000); }}>Clear filters</button></div>}
        <div className="catalog-foot"><span>Showing {visibleProducts.length} considered finds</span><a href="#top">Back to top <ArrowUpRight size={14} /></a></div></section>
      {recentlyViewed.length > 0 && <section className="recent-section"><div className="eyebrow">A LITTLE WHILE AGO</div><h2>Recently <em>peeked at.</em></h2><div className="recent-list">{recentlyViewed.map((id) => { const product = products.find((item) => item.id === id)!; return <button key={id} className="recent-item" onClick={() => openProduct(product)}><img src={imageUrl(product.image, 180)} alt="" /><span><small>{product.brand}</small><strong>{product.name}</strong><b>{formatPrice(product.price)}</b></span><ArrowUpRight size={15} /></button>; })}</div></section>}
      <section className="newsletter" id="story"><div className="newsletter-mark">m.</div><div><div className="eyebrow">NOTES FROM MORROW</div><h2>A good thing in your <em>inbox.</em></h2><p>New finds, little rituals, and 10% off your first order.</p></div><form onSubmit={(event) => event.preventDefault()}><label htmlFor="email">Your email address</label><div className="email-field"><input id="email" type="email" placeholder="you@example.com" /><button type="submit" aria-label="Subscribe"><ArrowRight size={17} /></button></div><small>No noise. Just the good stuff, occasionally.</small></form></section>
    </main>
    <footer className="site-footer"><a className="wordmark" href="#top">morrow<span>.</span></a><span>Thoughtfully found. Happily lived.</span><span>© 2026 Morrow Market</span></footer>
    {selectedProduct && <div className="detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null); }}><section className="product-detail" role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className="detail-close" onClick={() => setSelectedProduct(null)} aria-label="Close product details">×</button><div className="detail-main"><div className="detail-photo" style={{ backgroundColor: selectedProduct.color }}><img src={imageUrl(selectedProduct.image, 1000)} alt={selectedProduct.name} /></div><div className="detail-info"><div className="eyebrow">{selectedProduct.brand} · {selectedProduct.category.toUpperCase()}</div><h2 id="detail-title">{selectedProduct.name}</h2><div className="detail-rating"><Star size={15} fill="currentColor" /> <strong>{selectedProduct.rating}</strong><span>· {selectedProduct.reviews.toLocaleString('en-IN')} verified reviews</span></div><div className="detail-price"><strong>{formatPrice(selectedProduct.price)}</strong><del>{formatPrice(selectedProduct.oldPrice)}</del><span>{Math.round((1 - selectedProduct.price / selectedProduct.oldPrice) * 100)}% off</span></div><p className="detail-description">{selectedProduct.description ?? `Made for everyday moments, this thoughtfully selected ${selectedProduct.category.toLowerCase()} essential pairs considered design with dependable quality. An easy favorite, made to be used and loved for a long time.`}</p><div className="stock-note"><i /> In stock · Ready to make its way to you</div><div className="detail-actions"><button className="detail-add" onClick={() => { addToCart(selectedProduct.id); setNotice(`${selectedProduct.name} added to your bag`); }}>Add to bag <ShoppingBag size={16} /></button><button className={`detail-wish ${wishlist.includes(selectedProduct.id) ? 'wish-active' : ''}`} onClick={() => toggleWish(selectedProduct.id)} aria-label="Toggle wishlist"><Heart size={18} fill={wishlist.includes(selectedProduct.id) ? 'currentColor' : 'none'} /></button></div><div className="detail-benefits"><span>✓ Free delivery over ₹999</span><span>↗ Easy 30-day returns</span></div><ProductReviews productId={selectedProduct.id} rating={selectedProduct.rating} reviewCount={selectedProduct.reviews} token={authToken} onRequireAuth={() => setAuthOpen(true)} /></div></div>{relatedProducts.length > 0 && <div className="related-row"><strong>More good things in {selectedProduct.category.toLowerCase()}</strong><div>{relatedProducts.map((product) => <button key={product.id} onClick={() => openProduct(product)}><img src={imageUrl(product.image, 180)} alt="" /><span>{product.name}<b>{formatPrice(product.price)}</b></span></button>)}</div></div>}</section></div>}
    <button className="back-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUpRight size={18} /></button>
    <div className="mobile-bottom-nav"><a href="#shop"><Search size={19} /><span>Discover</span></a><a href="#edit"><Sparkles size={19} /><span>Categories</span></a><button onClick={() => setSavedOpen(true)}><Heart size={19} /><span>Saved {wishlist.length > 0 ? `(${wishlist.length})` : ''}</span></button><button onClick={() => setCartOpen(true)}><ShoppingBag size={19} /><span>Bag {cartCount > 0 ? `(${cartCount})` : ''}</span></button></div>
    {cartOpen && <div className="cart-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}><aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title"><div className="cart-heading"><div><div className="eyebrow">YOUR GOOD FINDS</div><h2 id="cart-title">Your bag <span>({cartCount})</span></h2></div><button className="detail-close" onClick={() => setCartOpen(false)} aria-label="Close bag">×</button></div>{cartCount === 0 ? <div className="cart-empty"><ShoppingBag size={29} strokeWidth={1.3} /><strong>Your bag is taking a little break.</strong><span>When something catches your eye, it’ll be right here.</span><button onClick={() => setCartOpen(false)}>Find something lovely <ArrowRight size={15} /></button></div> : <><div className="shipping-progress"><strong>{cartSubtotal >= 999 ? 'You unlocked free shipping!' : `Add ${formatPrice(999 - cartSubtotal)} for free shipping`}</strong><div><i style={{ width: `${Math.min(100, cartSubtotal / 999 * 100)}%` }} /></div></div><div className="cart-items">{cartProducts.map((product) => <article className="cart-line" key={product.id}><img src={imageUrl(product.image, 180)} alt={product.name} /><div className="cart-line-copy"><small>{product.brand}</small><strong>{product.name}</strong><span>{formatPrice(cartUnitPrice(product.id))}</span><div className="quantity-control"><button onClick={() => updateCartQuantity(product.id, cartItems[product.id] - 1)} aria-label={`Decrease ${product.name} quantity`}>−</button><span>{cartItems[product.id]}</span><button onClick={() => updateCartQuantity(product.id, cartItems[product.id] + 1)} aria-label={`Increase ${product.name} quantity`}>+</button></div></div><div className="cart-line-end"><strong>{formatPrice(cartUnitPrice(product.id) * cartItems[product.id])}</strong><button onClick={() => updateCartQuantity(product.id, 0)} aria-label={`Remove ${product.name} from bag`}>Remove</button></div></article>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><div><span>You saved</span><strong className="saving-value">−{formatPrice(cartSavings)}</strong></div><div><span>Delivery</span><strong>{cartDelivery === 0 ? 'FREE' : formatPrice(cartDelivery)}</strong></div><div className="cart-total"><span>Total</span><strong>{formatPrice(cartSubtotal + cartDelivery)}</strong></div><small>{authToken ? 'Prices and stock come from the server. Payments are simulated only.' : 'Guest bag totals use the demo catalog. Payments are simulated only.'}</small><button className="checkout-button" onClick={() => { setCartOpen(false); setCheckoutError(''); setOrderNumber(''); if (!authToken) { setCheckoutPendingAuth(true); setAuthOpen(true); } else if (accountDataReady) setCheckoutOpen(true); else setNotice('Loading your account bag…'); }}>Continue to checkout <ArrowRight size={16} /></button><button className="continue-shopping" onClick={() => setCartOpen(false)}>Keep exploring</button></div></>}</aside></div>}
    {checkoutOpen && <div className="checkout-backdrop"><section className="checkout-panel" role="dialog" aria-modal="true" aria-labelledby="checkout-title">{orderNumber ? <div className="order-confirmation"><button className="detail-close" onClick={() => setCheckoutOpen(false)} aria-label="Close order confirmation">×</button><div className="confirmation-check">✓</div><div className="eyebrow">THAT WAS A GOOD CHOICE</div><h2 id="checkout-title">Your order is in.</h2><p className="confirmation-copy">Thanks, {address.name}. We’re getting your finds ready to head your way.</p><div className="order-number">ORDER NUMBER<strong>{orderNumber}</strong></div><div className="tracking-steps"><div className="tracking-step step-done"><i /><span><strong>Order placed</strong><small>Just now · Confirmation received</small></span></div><div className="tracking-step"><i /><span><strong>Getting ready</strong><small>We’ll carefully pack your items</small></span></div><div className="tracking-step"><i /><span><strong>On its way</strong><small>Estimated delivery in 3–5 days</small></span></div></div><div className="confirmation-payment">Payment method <strong>{payment === 'upi' ? 'Mock UPI payment' : payment === 'wallet' ? 'Mock wallet' : 'Cash on delivery'}</strong><small>No payment was processed. This is a demo order.</small></div><button className="checkout-button" onClick={() => setCheckoutOpen(false)}>Back to the good finds <ArrowRight size={16} /></button></div> : <><div className="checkout-heading"><div><div className="eyebrow">A FEW LAST DETAILS</div><h2 id="checkout-title">Let’s get it to you.</h2></div><button className="detail-close" onClick={() => setCheckoutOpen(false)} aria-label="Close checkout">×</button></div><form className="checkout-form" onSubmit={submitOrder}><div className="checkout-columns"><div className="delivery-form"><section><h3>Delivery details</h3>{savedAddresses.length > 0 && <label className="form-field saved-address-select">Use a saved address<select defaultValue="" onChange={(event) => { const saved = savedAddresses.find((item) => item.id === event.target.value); if (saved) setAddress(saved); }}><option value="">Choose saved address</option>{savedAddresses.map((item) => <option key={item.id} value={item.id}>{item.label} · {item.city} · {item.postalCode}</option>)}</select></label>}<label className="form-field field-full">Full name<input required autoComplete="name" value={address.name} onChange={(event) => setAddress({ ...address, name: event.target.value })} placeholder="Name for the delivery" /></label><label className="form-field">Mobile number<input required type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="10-digit mobile number" /></label><label className="form-field">PIN code<input required inputMode="numeric" maxLength={6} autoComplete="postal-code" value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value.replace(/\D/g, '').slice(0, 6) })} placeholder="6-digit PIN code" /></label><label className="form-field field-full">Street address<input required autoComplete="street-address" value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} placeholder="House, street, area" /></label><label className="form-field">City<input required autoComplete="address-level2" value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} placeholder="Your city" /></label><label className="form-field">State<input required autoComplete="address-level1" value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} placeholder="Your state" /></label></section><section className="payment-section"><h3>Mock payment</h3><p>Choose a demo method. We never ask for card details.</p><label className={`payment-choice ${payment === 'upi' ? 'payment-selected' : ''}`}><input type="radio" name="payment" value="upi" checked={payment === 'upi'} onChange={() => setPayment('upi')} /><span><strong>UPI simulation</strong><small>Mock approval · No transfer is made</small></span><b>UPI</b></label><label className={`payment-choice ${payment === 'wallet' ? 'payment-selected' : ''}`}><input type="radio" name="payment" value="wallet" checked={payment === 'wallet'} onChange={() => setPayment('wallet')} /><span><strong>Demo wallet</strong><small>Simulated wallet confirmation</small></span><b>WALLET</b></label><label className={`payment-choice ${payment === 'cod' ? 'payment-selected' : ''}`}><input type="radio" name="payment" value="cod" checked={payment === 'cod'} onChange={() => setPayment('cod')} /><span><strong>Cash on delivery</strong><small>Pay in person when delivered</small></span><b>COD</b></label></section></div><aside className="checkout-order-summary"><h3>Your order</h3>{cartProducts.map((product) => <div className="checkout-item" key={product.id}><img src={imageUrl(product.image, 130)} alt="" /><span><strong>{product.name}</strong><small>Qty {cartItems[product.id]}</small></span><b>{formatPrice(cartUnitPrice(product.id) * cartItems[product.id])}</b></div>)}<div className="checkout-cost"><span>Subtotal</span><strong>{formatPrice(cartSubtotal)}</strong></div><div className="checkout-cost"><span>You saved</span><strong className="saving-value">−{formatPrice(cartSavings)}</strong></div><div className="checkout-cost"><span>Delivery</span><strong>{cartDelivery === 0 ? 'FREE' : formatPrice(cartDelivery)}</strong></div><div className="checkout-cost checkout-final"><span>Total</span><strong>{formatPrice(cartSubtotal + cartDelivery)}</strong></div><div className="mock-disclaimer">Mock checkout only. No real payment credentials are collected or processed.</div></aside></div>{checkoutError && <div className="checkout-error" role="alert">{checkoutError}</div>}<div className="checkout-actions"><button type="button" className="continue-shopping" onClick={() => { setCheckoutOpen(false); setCartOpen(true); }}>Back to bag</button><button type="submit" className="checkout-button" disabled={placingOrder}>{placingOrder ? 'Placing…' : 'Place demo order'} {!placingOrder && <ArrowRight size={16} />}</button></div></form></>}</section></div>}
    {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={completeAuthentication} />}
    {accountOpen && <div className="account-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAccountOpen(false); }}><section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title"><div className="account-panel-heading"><div><div className="eyebrow">YOUR MORROW SPACE</div><h2 id="account-title">Hello{profile.name ? `, ${profile.name.split(' ')[0]}` : ', there'}.</h2></div><button className="detail-close" onClick={() => setAccountOpen(false)} aria-label="Close profile">×</button></div><div className="account-tabs"><button className={accountTab === 'profile' ? 'selected-account-tab' : ''} onClick={() => { setAccountTab('profile'); setAccountMessage(''); }}>Your profile</button><button className={accountTab === 'addresses' ? 'selected-account-tab' : ''} onClick={() => { setAccountTab('addresses'); setAccountMessage(''); }}>Addresses <span>{savedAddresses.length}</span></button><button className={accountTab === 'orders' ? 'selected-account-tab' : ''} onClick={() => { setAccountTab('orders'); setAccountMessage(''); }}>Orders <span>{orders.length}</span></button></div>{accountTab === 'profile' ? <form className="profile-form" onSubmit={saveProfile}><p>Your name and phone are saved to your account.</p><label className="form-field">Full name<input required autoComplete="name" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} placeholder="Your name" /></label><label className="form-field">Email address<input type="email" autoComplete="email" value={profile.email} readOnly placeholder="you@example.com" /></label><label className="form-field">Mobile number<input type="tel" inputMode="numeric" maxLength={10} value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="10-digit mobile number" /></label><button className="account-save" type="submit">Save profile</button><button className="account-signout" type="button" onClick={signOut}>Sign out</button></form> : accountTab === 'addresses' ? <div className="addresses-view"><p>Save delivery details for a quicker demo checkout.</p>{savedAddresses.length ? <div className="saved-address-list">{savedAddresses.map((item) => <article key={item.id}><span className="address-pill">{item.label}</span><strong>{item.name}</strong><span>{item.line1}, {item.city}, {item.state} {item.postalCode}</span><small>{item.phone}</small><button onClick={() => void removeAddress(item.id)}>Remove</button></article>)}</div> : <div className="no-saved-address">No saved addresses yet.</div>}<form className="address-form" onSubmit={saveAddress}><h3>Add an address</h3><label className="form-field">Save as<select value={addressLabel} onChange={(event) => setAddressLabel(event.target.value)}><option>Home</option><option>Work</option><option>Other</option></select></label><label className="form-field">Full name<input required value={address.name} onChange={(event) => setAddress({ ...address, name: event.target.value })} /></label><label className="form-field">Mobile number<input required inputMode="numeric" maxLength={10} value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value.replace(/\D/g, '').slice(0, 10) })} /></label><label className="form-field">Street address<input required value={address.line1} onChange={(event) => setAddress({ ...address, line1: event.target.value })} /></label><div className="address-form-row"><label className="form-field">City<input required value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></label><label className="form-field">State<input required value={address.state} onChange={(event) => setAddress({ ...address, state: event.target.value })} /></label><label className="form-field">PIN code<input required inputMode="numeric" maxLength={6} value={address.postalCode} onChange={(event) => setAddress({ ...address, postalCode: event.target.value.replace(/\D/g, '').slice(0, 6) })} /></label></div><button className="account-save" type="submit">Save address</button></form></div> : <div className="orders-view">{orders.length === 0 ? <div className="no-saved-address">Your placed orders will show up here.</div> : orders.map((order) => <article className="order-card" key={order.id}><header><span><small>ORDER PLACED</small><strong>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong></span><span><small>ORDER NUMBER</small><strong>{order.id}</strong></span><span><small>ORDER TOTAL</small><strong>{formatPrice(order.subtotal + order.delivery)}</strong></span></header><div className="order-card-items">{order.items.map((item) => { const product = products.find((entry) => entry.id === item.productId); const itemName = item.name || product?.name || 'Order item'; const itemImage = item.image || product?.image || ''; const itemPrice = item.unitPrice ?? product?.price ?? 0; return <div key={item.productId}><img src={imageUrl(itemImage, 140)} alt="" /><span><strong>{itemName}</strong><small>Qty {item.quantity} · {formatPrice(itemPrice * item.quantity)}</small></span></div>; })}</div><div className="order-card-tracking"><span className="order-status-dot" /><span><strong>{order.status}</strong><small>We’ll update your tracking as your order moves.</small></span></div><button className="order-track-button" onClick={() => setNotice(`Order ${order.id} is confirmed and being prepared.`)}>Track order <ArrowRight size={14} /></button></article>)}</div>}{accountMessage && <div className="account-message" role="status">{accountMessage}</div>}<div className="account-local-note">Profile, saved addresses, cart, and order history sync with the account API. Saved finds and recent views are stored on this device.</div></section></div>}
    {savedOpen && <div className="account-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSavedOpen(false); }}><section className="saved-panel" role="dialog" aria-modal="true" aria-labelledby="saved-title"><div className="account-panel-heading"><div><div className="eyebrow">KEPT CLOSE</div><h2 id="saved-title">Your saved finds.</h2></div><button className="detail-close" onClick={() => setSavedOpen(false)} aria-label="Close saved items">×</button></div>{wishlist.length === 0 ? <div className="no-saved-address">Tap the heart on anything you like and it’ll be waiting here.</div> : <div className="saved-product-list">{products.filter((product) => wishlist.includes(product.id)).map((product) => <article key={product.id}><img src={imageUrl(product.image, 200)} alt={product.name} /><div><small>{product.brand}</small><strong>{product.name}</strong><span>{formatPrice(product.price)}</span></div><button onClick={() => { setSavedOpen(false); openProduct(product); }}>View</button><button className="saved-remove" onClick={() => toggleWish(product.id)} aria-label={`Remove ${product.name} from saved items`}>×</button></article>)}</div>}<button className="account-save" onClick={() => { setSavedOpen(false); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' }); }}>Keep exploring</button></section></div>}
    {notice && <div className="toast-message" role="status" aria-live="polite"><span>✓</span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}
  </div>;
}
export default App;
