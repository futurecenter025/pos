/**
 * Professional POS System v2.0
 * Architecture: Store (Model) - View Controllers - Auth
 */

// --- STATE MANAGEMENT ---
const Store = {
    data: {
        products: [],
        categories: [],
        sales: [],
        settings: {
            storeName: 'Electronics Store',
            primaryColor: '#4361ee'
        }
    },

    init() {
        const saved = localStorage.getItem('epos_db_v2');
        if (saved) {
            try {
                this.data = JSON.parse(saved);
                // Ensure settings exist if migrating
                if (!this.data.settings) this.data.settings = { storeName: 'E-Store', primaryColor: '#4361ee' };
            } catch (e) { console.error('Data corrupted, resetting'); }
        } else {
            // Seed data for new users
            this.seed();
        }
        if (!this.data.settings.address) this.data.settings.address = 'العراق - بغداد';
        this.applySettings();
        this.migrateCategories();
    },

    migrateCategories() {
        // Ensure categories are objects {name, icon}
        this.data.categories = this.data.categories.map(c => {
            if (typeof c === 'string') return { name: c, icon: 'fa-tag' };
            return c;
        });
        // Update product categories to match names (simplicity)
    },

    save() {
        localStorage.setItem('epos_db_v2', JSON.stringify(this.data));
    },

    seed() {
        this.data.products = [
            { id: 1, name: "IPhone 13 Pro", price: 1500, cost: 1200, stock: 10, category: "Mobiles", barcode: "1001", image: "" },
            { id: 2, name: "Case Silicon", price: 20, cost: 5, stock: 50, category: "Accessories", barcode: "1002", image: "" }
        ];
        this.data.categories = [
            { name: "Mobiles", icon: "fa-mobile-screen" },
            { name: "Accessories", icon: "fa-plug" },
            { name: "Laptops", icon: "fa-laptop" }
        ];
        this.save();
    },

    applySettings() {
        document.documentElement.style.setProperty('--primary', this.data.settings.primaryColor);
        // Also update text elements
        const titleSidebar = document.getElementById('store-title-sidebar');
        if (titleSidebar) titleSidebar.innerText = this.data.settings.storeName;
    }
};

// --- AUTHENTICATION ---
const Auth = {
    user: null,

    login(username, password) {
        if (username === 'admin' && password === '1920') {
            this.user = { name: 'Admin', role: 'admin' };
            return true;
        }
        if (username === 'user' && password === '1111') {
            this.user = { name: 'Cashier', role: 'user' };
            return true;
        }
        return false;
    },

    logout() {
        if (confirm('تسجيل الخروج؟')) {
            this.user = null;
            Router.navigate('auth');
        }
    },

    checkPermission(viewName) {
        if (!this.user) return false;
        if (this.user.role === 'admin') return true;
        // User can only access POS
        return viewName === 'pos';
    }
};

// --- ROUTER ---
const Router = {
    current: 'auth',

    navigate(view) {
        // Auth Check
        if (view !== 'auth' && !Auth.user) {
            this.showView('auth');
            return;
        }

        // Permission Check
        if (view !== 'auth' && !Auth.checkPermission(view)) {
            alert('ليس لديك صلاحية للوصول إلى هذه الصفحة');
            return;
        }

        this.current = view;
        this.showView(view === 'auth' ? 'auth-view' : 'app-view');

        if (view !== 'auth') {
            // Hide all sub-sections
            document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));

            // Show target
            const target = document.getElementById(`view-${view}`);
            if (target) {
                target.classList.remove('hidden');
                // Trigger Init Logic
                if (view === 'pos') POS.init();
                if (view === 'dashboard') Dashboard.init();
                if (view === 'products') ProductManager.init();
                if (view === 'categories') CategoryManager.init();
                if (view === 'settings') Settings.init();
            }

            // Close sidebar on navigate (Mobile)
            UI.closeSidebar();

            // Update Sidebar Active State
            document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
            // This is a naive selector, but works for now. 
            // Better: add IDs to nav items. We'll skip for brevity as structure is simple.
        }
    },

    showView(mainId) {
        document.getElementById('auth-view').classList.add('hidden');
        document.getElementById('app-view').classList.add('hidden');
        document.getElementById(mainId).classList.remove('hidden');

        // Hide mobile header if in auth
        const mobileHeader = document.querySelector('.mobile-header');
        if (mainId === 'auth-view') {
            mobileHeader.style.display = 'none';
        } else if (window.innerWidth <= 768) {
            mobileHeader.style.display = 'flex';
        }
    }
};

// --- UI UTILS ---
const UI = {
    toggleSidebar() {
        const sidebar = document.querySelector('.sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar.classList.toggle('active');
        overlay.classList.toggle('hidden');
    },

    toggleMobileCart() {
        const cart = document.querySelector('.cart-panel');
        cart.classList.toggle('active');
    },

    closeSidebar() {
        document.querySelector('.sidebar').classList.remove('active');
        document.getElementById('sidebar-overlay').classList.add('hidden');
    }
};

// --- POS CONTROLLER ---
const POS = {
    currentCat: 'All',

    init() {
        this.renderCategories();
        this.renderProducts();
        Cart.updateUI();
    },

    renderCategories() {
        const cats = [{ name: 'All', icon: 'fa-list' }, ...Store.data.categories];
        const container = document.getElementById('category-tabs');
        container.innerHTML = cats.map(c =>
            `<div class="cat-tab ${this.currentCat === c.name ? 'active' : ''}" onclick="POS.setCategory('${c.name}')">
                <i class="fa-solid ${c.icon}"></i> ${c.name}
            </div>`
        ).join('');
    },

    setCategory(c) {
        this.currentCat = c;
        this.renderCategories();
        this.renderProducts();
    },

    renderProducts() {
        const grid = document.getElementById('pos-grid');
        const search = document.getElementById('pos-search').value.toLowerCase();

        const filtered = Store.data.products.filter(p => {
            const matchCat = this.currentCat === 'All' || p.category === this.currentCat;
            const matchSearch = p.name.toLowerCase().includes(search);
            return matchCat && matchSearch;
        });

        grid.innerHTML = filtered.map(p => `
            <div class="product-card" onclick="Cart.add(${p.id})">
                <span class="stock-badge" style="${p.stock < 5 ? 'color:red' : ''}">${p.stock}</span>
                <img src="${p.image || 'https://cdn-icons-png.flaticon.com/512/2933/2933190.png'}" class="p-img">
                <div class="p-details">
                    <h4>${p.name}</h4>
                    <div class="p-price">${p.price.toLocaleString()}</div>
                </div>
            </div>
        `).join('');
    }
};

// --- CART CONTROLLER ---
const Cart = {
    items: [],

    add(productId) {
        const product = Store.data.products.find(p => p.id === productId);
        if (!product) return;
        if (product.stock <= 0) return alert('نفذت الكمية!');

        const existing = this.items.find(i => i.id === productId);
        if (existing) {
            if (existing.qty >= product.stock) return alert('الكمية غير متوفرة');
            existing.qty++;
        } else {
            this.items.push({
                id: product.id,
                name: product.name,
                price: product.price, // Sale Price (editable)
                cost: product.cost || 0, // Snapshot cost
                qty: 1,
                maxStock: product.stock
            });
        }
        this.updateUI();
    },

    updateQty(id, delta) {
        const item = this.items.find(i => i.id === id);
        if (!item) return;

        const newQty = item.qty + delta;
        if (newQty > item.maxStock) return alert('الكمية غير متوفرة');
        if (newQty <= 0) {
            this.items = this.items.filter(i => i.id !== id);
        } else {
            item.qty = newQty;
        }
        this.updateUI();
    },

    updatePrice(id, newPrice) {
        const item = this.items.find(i => i.id === id);
        if (item) {
            item.price = parseFloat(newPrice) || 0;
            this.updateUI();
        }
    },

    clear() {
        this.items = [];
        this.updateUI();
    },

    updateUI() {
        const container = document.getElementById('cart-body');
        let total = 0;
        let count = 0;

        container.innerHTML = this.items.map(item => {
            total += item.price * item.qty;
            count += item.qty;
            return `
                <div class="cart-item">
                    <div class="cart-item-info">
                        <h5>${item.name}</h5>
                        <input type="number" value="${item.price}" 
                            class="price-edit" onchange="Cart.updatePrice(${item.id}, this.value)">
                    </div>
                    <div class="qty-controls">
                        <button class="qty-btn" onclick="Cart.updateQty(${item.id}, -1)">-</button>
                        <span>${item.qty}</span>
                        <button class="qty-btn" onclick="Cart.updateQty(${item.id}, 1)">+</button>
                        <button class="qty-btn" onclick="Cart.updateQty(${item.id}, -${item.qty})" style="background:var(--danger); color:white; margin-right:5px">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        document.getElementById('cart-total').innerText = total.toLocaleString() + ' د.ع';
        document.getElementById('cart-count').innerText = count;
        document.getElementById('mobile-cart-count').innerText = count;
    },

    checkout() {
        if (this.items.length === 0) return alert('السلة فارغة');

        const total = this.items.reduce((sum, i) => sum + (i.price * i.qty), 0);
        const profit = this.items.reduce((sum, i) => sum + ((i.price - i.cost) * i.qty), 0);

        const sale = {
            id: Date.now(),
            date: new Date().toISOString(),
            total,
            profit,
            items: [...this.items],
            user: Auth.user.name
        };

        // Update Stock
        this.items.forEach(item => {
            const p = Store.data.products.find(x => x.id === item.id);
            if (p) p.stock -= item.qty;
        });

        Store.data.sales.push(sale);
        Store.save();

        this.printReceipt(sale);
        this.clear();
        POS.renderProducts(); // Refresh stock UI
    },

    printReceipt(sale) {
        const area = document.getElementById('print-area');
        const date = new Date(sale.date).toLocaleString('ar-IQ');

        const rows = sale.items.map(i => `
            <tr>
                <td style="width:50%">${i.name}</td>
                <td style="width:20%; text-align:center">${i.qty}</td>
                <td style="width:30%; text-align:left">${(i.price * i.qty).toLocaleString()}</td>
            </tr>
        `).join('');

        area.innerHTML = `
            <div class="text-center" style="direction: rtl;">
                <h2 style="margin:0">${Store.data.settings.storeName}</h2>
                <p style="margin:5px 0; font-size:0.8rem">${date}</p>
                <div class="dotted-line"></div>
                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th style="text-align:right">المادة</th>
                            <th style="text-align:center">العدد</th>
                            <th style="text-align:left">السعر</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <div class="dotted-line"></div>
                <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:1.1rem">
                    <span>الإجمالي:</span>
                    <span>${sale.total.toLocaleString()} د.ع</span>
                </div>
                <div class="dotted-line"></div>
                <p style="margin-top:10px; font-size:0.8rem">العنوان: ${Store.data.settings.address || ''}</p>
                <p style="margin-top:5px; font-size:0.8rem">شكراً لزيارتكم</p>
            </div>
        `;
        window.print();
    }
};

// --- DASHBOARD CONTROLLER ---
const Dashboard = {
    init() {
        const sales = Store.data.sales;
        const today = new Date().toDateString();
        const thisMonth = new Date().getMonth();

        // Calc Stats
        let salesToday = 0;
        let profitToday = 0;
        let salesMonth = 0;

        sales.forEach(s => {
            const d = new Date(s.date);
            if (d.toDateString() === today) {
                salesToday += s.total;
                profitToday += s.profit;
            }
            if (d.getMonth() === thisMonth) {
                salesMonth += s.total;
            }
        });

        document.getElementById('stat-sales-today').innerText = salesToday.toLocaleString();
        document.getElementById('stat-profit-today').innerText = profitToday.toLocaleString();
        document.getElementById('stat-sales-month').innerText = salesMonth.toLocaleString();

        // Render Table (Last 10)
        const tbody = document.getElementById('sales-table-body');
        const recent = [...sales].reverse().slice(0, 10);

        tbody.innerHTML = recent.map((s, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>${new Date(s.date).toLocaleTimeString()}</td>
                <td>${s.items.length}</td>
                <td>${s.total.toLocaleString()}</td>
                <td style="color: var(--success)">${s.profit ? s.profit.toLocaleString() : '-'}</td>
            </tr>
        `).join('');
    },

    printDailyReport() {
        const sales = Store.data.sales;
        const todayStr = new Date().toDateString();
        const now = new Date();

        let salesToday = 0;
        let profitToday = 0;
        let count = 0;

        sales.forEach(s => {
            const d = new Date(s.date);
            if (d.toDateString() === todayStr) {
                salesToday += s.total;
                profitToday += s.profit;
                count++;
            }
        });

        const area = document.getElementById('print-area');
        area.innerHTML = `
             <div class="text-center" style="direction: rtl;">
                <h2 style="margin:0">تقرير الأرباح اليومي</h2>
                <p style="margin:5px 0;">${Store.data.settings.storeName}</p>
                <p style="margin:5px 0; font-size:0.8rem">التاريخ: ${now.toLocaleDateString('ar-IQ')}</p>
                <div class="dotted-line"></div>
                
                <table style="width:100%; font-size: 1rem; text-align:right;">
                    <tr>
                        <td style="padding:5px 0;">عدد المبيعات:</td>
                        <td style="text-align:left;">${count}</td>
                    </tr>
                    <tr>
                        <td style="padding:5px 0;">إجمالي المبيعات:</td>
                        <td style="text-align:left;">${salesToday.toLocaleString()} د.ع</td>
                    </tr>
                    <tr style="font-weight:bold; border-top:1px solid #000">
                        <td style="padding:10px 0;">صافي الأرباح:</td>
                        <td style="text-align:left;">${profitToday.toLocaleString()} د.ع</td>
                    </tr>
                </table>

                <div class="dotted-line"></div>
                <p style="margin:5px 0; font-size:0.75rem">العنوان: ${Store.data.settings.address || ''}</p>
                <p style="margin:5px 0; font-size:0.75rem">المستخدم: ${Auth.user ? Auth.user.name : ''}</p>
            </div>
        `;
        window.print();
    }
};

// --- PRODUCT MANAGER ---
const ProductManager = {
    init() {
        this.render();
        // Populate Datalist
        const dl = document.getElementById('cat-suggestions');
        dl.innerHTML = Store.data.categories.map(c => `<option value="${c.name}">`).join('');
    },

    render() {
        const container = document.getElementById('manage-grid');
        container.innerHTML = Store.data.products.map(p => {
            const catObj = Store.data.categories.find(c => c.name === p.category);
            return `
            <div class="product-card">
                <div style="display:flex; justify-content:space-between; align-items:start;">
                    <div>
                        <img src="${p.image || 'https://cdn-icons-png.flaticon.com/512/2933/2933190.png'}" style="width:50px; height:50px; object-fit:contain; border-radius:8px; background:white; margin-bottom:10px;">
                        <h4>${p.name}</h4>
                    </div>
                    <div style="display:flex; gap:5px">
                        <button onclick="ProductManager.edit(${p.id})" style="background:none; border:none; color:var(--primary); cursor:pointer"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="ProductManager.delete(${p.id})" style="background:none; border:none; color:var(--danger); cursor:pointer"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
                <p>صنف: ${p.category} <i class="fa-solid ${catObj ? catObj.icon : 'fa-tag'}"></i></p>
                <p>سعر البيع: ${p.price}</p>
                <p>المخزون: ${p.stock} | باركود: ${p.barcode || '-'}</p>
                <p style="color:var(--text-muted); font-size:0.8rem">التكلفة: ${p.cost || 0}</p>
            </div>
        `;
        }).join('');
    },

    openModal() {
        document.getElementById('product-form').reset();
        document.getElementById('p-id').value = '';
        document.getElementById('product-modal').classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('product-modal').classList.add('hidden');
    },

    edit(id) {
        const p = Store.data.products.find(x => x.id === id);
        if (!p) return;
        document.getElementById('p-id').value = p.id;
        document.getElementById('p-name').value = p.name;
        document.getElementById('p-price').value = p.price;
        document.getElementById('p-cost').value = p.cost || 0;
        document.getElementById('p-stock').value = p.stock;
        document.getElementById('p-barcode').value = p.barcode || '';
        document.getElementById('p-cat').value = p.category;
        document.getElementById('p-img-file').value = ''; // Reset file input
        document.getElementById('product-modal').classList.remove('hidden');
    },

    save(e) {
        e.preventDefault();
        const id = document.getElementById('p-id').value;
        const name = document.getElementById('p-name').value;
        const price = parseFloat(document.getElementById('p-price').value);
        const cost = parseFloat(document.getElementById('p-cost').value);
        const stock = parseInt(document.getElementById('p-stock').value);
        const barcode = document.getElementById('p-barcode').value;
        const cat = document.getElementById('p-cat').value;
        const fileInput = document.getElementById('p-img-file');
        const file = fileInput.files[0];

        const executeSave = (imgBase64) => {
            // Check if category exists, addTo set
            if (!Store.data.categories.find(c => c.name === cat)) {
                Store.data.categories.push({ name: cat, icon: 'fa-tag' });
            }

            if (id) {
                // Edit
                const p = Store.data.products.find(x => x.id == id);
                if (p) {
                    p.name = name; p.price = price; p.cost = cost; p.stock = stock; p.category = cat;
                    p.barcode = barcode;
                    if (imgBase64) p.image = imgBase64;
                }
            } else {
                // Add
                Store.data.products.push({
                    id: Date.now(), name, price, cost, stock, category: cat,
                    barcode,
                    image: imgBase64 || ''
                });
            }
            Store.save();
            this.closeModal();
            this.init();
        };

        if (file) {
            const reader = new FileReader();
            reader.onload = (evt) => executeSave(evt.target.result);
            reader.readAsDataURL(file);
        } else {
            executeSave(null);
        }
    },

    delete(id) {
        if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
        Store.data.products = Store.data.products.filter(p => p.id != id);
        Store.save();
        this.init();
    }
};

// --- CATEGORY MANAGER ---
const CategoryManager = {
    init() {
        this.render();
    },

    render() {
        const container = document.getElementById('category-grid');
        container.innerHTML = Store.data.categories.map(c => `
            <div class="product-card">
                <div style="display:flex; justify-content:space-between">
                    <h4><i class="fa-solid ${c.icon}"></i> ${c.name}</h4>
                    <div style="display:flex; gap:5px">
                        <button onclick="CategoryManager.edit('${c.name}')" style="background:none; border:none; color:var(--primary); cursor:pointer"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="CategoryManager.delete('${c.name}')" style="background:none; border:none; color:var(--danger); cursor:pointer"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
            </div>
        `).join('');
    },

    openModal() {
        document.getElementById('category-form').reset();
        document.getElementById('c-old-name').value = '';
        document.getElementById('category-modal').classList.remove('hidden');
    },

    closeModal() {
        document.getElementById('category-modal').classList.add('hidden');
    },

    edit(name) {
        const c = Store.data.categories.find(x => x.name === name);
        if (!c) return;
        document.getElementById('c-old-name').value = c.name;
        document.getElementById('c-name').value = c.name;
        document.getElementById('c-icon').value = c.icon;
        document.getElementById('category-modal').classList.remove('hidden');
    },

    save(e) {
        e.preventDefault();
        const oldName = document.getElementById('c-old-name').value;
        const name = document.getElementById('c-name').value;
        const icon = document.getElementById('c-icon').value;

        if (oldName) {
            // Update existing
            const c = Store.data.categories.find(x => x.name === oldName);
            if (c) {
                c.name = name;
                c.icon = icon;
                // Update products that use this category name
                Store.data.products.forEach(p => {
                    if (p.category === oldName) p.category = name;
                });
            }
        } else {
            // Check for duplicates
            if (Store.data.categories.find(x => x.name === name)) return alert('الصنف موجود مسبقاً');
            Store.data.categories.push({ name, icon });
        }
        Store.save();
        this.closeModal();
        this.init();
    },

    delete(name) {
        if (!confirm('هل أنت متأكد من حذف الصنف؟ لن يتم حذف المنتجات التابعة له.')) return;
        Store.data.categories = Store.data.categories.filter(c => c.name !== name);
        Store.save();
        this.init();
    }
};

// --- SETTINGS & DATA ---
const DataMgr = {
    exportData() {
        const products = Store.data.products;
        if (products.length === 0) return alert('لا توجد منتجات لتصديرها');

        // CSV Header
        const header = ["id", "name", "price", "cost", "stock", "category", "barcode", "image"];
        const rows = products.map(p => [
            p.id,
            `"${p.name.replace(/"/g, '""')}"`,
            p.price,
            p.cost || 0,
            p.stock,
            `"${p.category.replace(/"/g, '""')}"`,
            `"${(p.barcode || '').replace(/"/g, '""')}"`,
            `"${(p.image || '').replace(/"/g, '""')}"`
        ].join(','));

        const csvContent = "\ufeff" + [header.join(','), ...rows].join('\n'); // Add BOM for Excel UTF-8
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `epos_products_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
    },

    triggerImport() {
        document.getElementById('import-file').setAttribute('accept', '.csv');
        document.getElementById('import-file').click();
    },

    importData(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const text = evt.target.result;
                const lines = text.split('\n').filter(l => l.trim() !== '');
                if (lines.length < 2) throw new Error('Invalid CSV');

                const header = lines[0].split(',');
                const products = [];

                for (let i = 1; i < lines.length; i++) {
                    const currentLine = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
                    if (!currentLine) continue;

                    const clean = (str) => str ? str.replace(/^"|"$/g, '').replace(/""/g, '"') : '';

                    products.push({
                        id: parseInt(clean(currentLine[0])) || Date.now() + i,
                        name: clean(currentLine[1]),
                        price: parseFloat(clean(currentLine[2])) || 0,
                        cost: parseFloat(clean(currentLine[3])) || 0,
                        stock: parseInt(clean(currentLine[4])) || 0,
                        category: clean(currentLine[5]),
                        barcode: clean(currentLine[6]) || '',
                        image: clean(currentLine[7]) || ''
                    });
                }

                if (confirm(`تم العثور على ${products.length} منتج. هل تريد استبدال البيانات الحالية؟`)) {
                    Store.data.products = products;
                    Store.save();
                    location.reload();
                }
            } catch (err) {
                console.error(err);
                alert('خطأ في معالجة ملف CSV. تأكد من الصيغة الصحيحة.');
            }
        };
        reader.readAsText(file);
    },

    resetAll() {
        if (confirm('هل أنت متأكد من مسح جميع سجلات المبيعات والأرباح؟ لن يتم مسح المنتجات.')) {
            Store.data.sales = [];
            Store.save();
            location.reload();
        }
    }
};

const Settings = {
    init() {
        document.getElementById('settings-storebox').value = Store.data.settings.storeName;
        document.getElementById('settings-address').value = Store.data.settings.address || '';
        document.getElementById('settings-color').value = Store.data.settings.primaryColor;

        document.getElementById('settings-storebox').onchange = (e) => {
            Store.data.settings.storeName = e.target.value;
            Store.save();
            Store.applySettings();
        };

        document.getElementById('settings-address').onchange = (e) => {
            Store.data.settings.address = e.target.value;
            Store.save();
        };

        document.getElementById('settings-color').onchange = (e) => {
            Store.data.settings.primaryColor = e.target.value;
            Store.save();
            Store.applySettings();
        };
    }
}

// --- SCANNER MODULE ---
const Scanner = {
    html5QrCode: null,
    targetInputId: null,

    open(targetId = null) {
        this.targetInputId = targetId;
        document.getElementById('scanner-modal').classList.remove('hidden');
        this.start();
    },

    close() {
        if (this.html5QrCode) {
            this.html5QrCode.stop().then(() => {
                document.getElementById('scanner-modal').classList.add('hidden');
                this.targetInputId = null;
            }).catch(err => {
                console.error("Stop failed", err);
                document.getElementById('scanner-modal').classList.add('hidden');
            });
        } else {
            document.getElementById('scanner-modal').classList.add('hidden');
        }
    },

    start() {
        this.html5QrCode = new Html5Qrcode("reader");
        const config = { fps: 10, qrbox: { width: 250, height: 250 } };

        this.html5QrCode.start(
            { facingMode: "environment" },
            config,
            (decodedText) => {
                this.handleSuccess(decodedText);
            },
            (errorMessage) => {
                // Ignore scanning errors
            }
        ).catch((err) => {
            console.error("Unable to start scanning", err);
            alert("فشل تشغيل الكاميرا. تأكد من إعطاء الصلاحيات.");
            this.close();
        });
    },

    handleSuccess(decodedText) {
        // Feedback
        if (window.navigator.vibrate) window.navigator.vibrate(100);

        if (this.targetInputId) {
            // Populate target input
            const input = document.getElementById(this.targetInputId);
            if (input) input.value = decodedText;
            this.close();
        } else {
            // Find product for POS
            const product = Store.data.products.find(p => p.barcode === decodedText);
            if (product) {
                Cart.add(product.id);
                this.close();
            } else {
                console.log("Product not found for barcode:", decodedText);
                // Optionally show a toast or alert
            }
        }
    }
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    Store.init();

    // Auth Listeners
    document.getElementById('login-form').onsubmit = (e) => {
        e.preventDefault();
        const u = document.getElementById('login-username').value;
        const p = document.getElementById('login-password').value;
        if (Auth.login(u, p)) {
            Router.navigate('pos');
            document.getElementById('user-role-display').innerText = Auth.user.name;
            // Admin Check visibility
            if (Auth.user.role !== 'admin') {
                document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
            } else {
                document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
            }
        } else {
            alert('بيانات الدخول غير صحيحة');
        }
    };

    // Product Form
    document.getElementById('product-form').onsubmit = (e) => ProductManager.save(e);

    // Category Form
    document.getElementById('category-form').onsubmit = (e) => CategoryManager.save(e);

    // Search & Barcode
    const searchInput = document.getElementById('pos-search');
    searchInput.addEventListener('input', () => POS.renderProducts());

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const val = searchInput.value.trim();
            if (!val) return;

            // Try Barcode Match First
            const product = Store.data.products.find(p => p.barcode === val);
            if (product) {
                Cart.add(product.id);
                searchInput.value = '';
                POS.renderProducts();
            }
        }
    });

    // Import
    document.getElementById('import-file').onchange = DataMgr.importData;

    // Clock
    setInterval(() => {
        const time = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
        document.getElementById('clock-display').innerText = time;
        const mobileClock = document.getElementById('mobile-clock');
        if (mobileClock) mobileClock.innerText = time;
    }, 1000);
    // Router Initial
    Router.navigate('auth');
});
