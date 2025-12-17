// src/utils/seeder.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/database');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');

// Dữ liệu mẫu
const users = [
  {
    email: 'admin@example.com',
    password: '123456',
    fullName: 'Admin',
    phone: '0123456789',
    role: 'admin'
  },
  {
    email: 'user@example.com',
    password: '123456',
    fullName: 'Nguyễn Văn A',
    phone: '0987654321',
    role: 'customer',
    address: {
      street: '123 Đường ABC',
      city: 'TP. Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Phường Bến Nghé'
    }
  }
];

const categories = [
  // Danh mục gốc
  { name: 'Áo', description: 'Các loại áo thời trang', parent: null, order: 1 },
  { name: 'Quần', description: 'Các loại quần thời trang', parent: null, order: 2 },
  { name: 'Váy', description: 'Các loại váy đẹp', parent: null, order: 3 },
  { name: 'Phụ kiện', description: 'Phụ kiện thời trang', parent: null, order: 4 }
];

const subCategories = [
  // Danh mục con của Áo
  { name: 'Áo thun', parent: 'Áo' },
  { name: 'Áo sơ mi', parent: 'Áo' },
  { name: 'Áo khoác', parent: 'Áo' },
  { name: 'Áo len', parent: 'Áo' },
  
  // Danh mục con của Quần
  { name: 'Quần jean', parent: 'Quần' },
  { name: 'Quần tây', parent: 'Quần' },
  { name: 'Quần short', parent: 'Quần' },
  { name: 'Quần jogger', parent: 'Quần' },
  
  // Danh mục con của Váy
  { name: 'Váy ngắn', parent: 'Váy' },
  { name: 'Váy dài', parent: 'Váy' },
  { name: 'Váy công sở', parent: 'Váy' },
  
  // Danh mục con của Phụ kiện
  { name: 'Túi xách', parent: 'Phụ kiện' },
  { name: 'Mũ nón', parent: 'Phụ kiện' },
  { name: 'Thắt lưng', parent: 'Phụ kiện' }
];

const products = [
  {
    name: 'Áo thun nam basic trắng',
    description: 'Áo thun nam basic, chất liệu cotton 100%, thoáng mát, phù hợp mọi lứa tuổi',
    price: 150000,
    originalPrice: 200000,
    discount: 25,
    category: 'Áo thun',
    brand: 'Local Brand',
    images: [
      'https://via.placeholder.com/500x500/fff/000?text=Ao+Thun+1',
      'https://via.placeholder.com/500x500/fff/000?text=Ao+Thun+2'
    ],
    sizes: [
      { name: 'M', stock: 50 },
      { name: 'L', stock: 40 },
      { name: 'XL', stock: 30 }
    ],
    colors: [
      { name: 'Trắng', code: '#FFFFFF', stock: 60 },
      { name: 'Đen', code: '#000000', stock: 60 }
    ],
    isFeatured: true
  },
  {
    name: 'Áo sơ mi nam công sở',
    description: 'Áo sơ mi nam công sở cao cấp, form slim fit, chất vải mềm mại',
    price: 350000,
    category: 'Áo sơ mi',
    brand: 'The Men',
    images: ['https://via.placeholder.com/500x500/4169E1/fff?text=Ao+So+Mi'],
    sizes: [
      { name: 'M', stock: 30 },
      { name: 'L', stock: 35 },
      { name: 'XL', stock: 25 }
    ],
    colors: [
      { name: 'Xanh dương', code: '#4169E1', stock: 45 },
      { name: 'Trắng', code: '#FFFFFF', stock: 45 }
    ],
    isFeatured: true
  },
  {
    name: 'Quần jean nam slim fit',
    description: 'Quần jean nam form slim fit, co giãn nhẹ, tôn dáng',
    price: 450000,
    originalPrice: 550000,
    discount: 18,
    category: 'Quần jean',
    brand: 'Levi\'s',
    images: ['https://via.placeholder.com/500x500/000080/fff?text=Quan+Jean'],
    sizes: [
      { name: 'M', stock: 25 },
      { name: 'L', stock: 30 },
      { name: 'XL', stock: 20 }
    ],
    colors: [
      { name: 'Xanh đen', code: '#000080', stock: 40 },
      { name: 'Xanh nhạt', code: '#87CEEB', stock: 35 }
    ],
    isFeatured: false
  },
  {
    name: 'Váy ngắn nữ dạo phố',
    description: 'Váy ngắn nữ trẻ trung, năng động, phù hợp đi chơi dạo phố',
    price: 280000,
    category: 'Váy ngắn',
    brand: 'IVY moda',
    images: ['https://via.placeholder.com/500x500/FF69B4/fff?text=Vay+Ngan'],
    sizes: [
      { name: 'S', stock: 20 },
      { name: 'M', stock: 25 },
      { name: 'L', stock: 15 }
    ],
    colors: [
      { name: 'Hồng', code: '#FF69B4', stock: 30 },
      { name: 'Đen', code: '#000000', stock: 30 }
    ],
    isFeatured: true
  },
  {
    name: 'Áo khoác hoodie unisex',
    description: 'Áo khoác hoodie unisex, chất nỉ bông dày dặn, giữ ấm tốt',
    price: 420000,
    category: 'Áo khoác',
    brand: 'Coolmate',
    images: ['https://via.placeholder.com/500x500/808080/fff?text=Ao+Khoac'],
    sizes: [
      { name: 'M', stock: 35 },
      { name: 'L', stock: 40 },
      { name: 'XL', stock: 25 }
    ],
    colors: [
      { name: 'Xám', code: '#808080', stock: 50 },
      { name: 'Đen', code: '#000000', stock: 50 }
    ],
    isFeatured: true
  },
  {
    name: 'Túi xách nữ da PU',
    description: 'Túi xách nữ da PU cao cấp, thiết kế sang trọng',
    price: 380000,
    originalPrice: 500000,
    discount: 24,
    category: 'Túi xách',
    brand: 'Charles & Keith',
    images: ['https://via.placeholder.com/500x500/8B4513/fff?text=Tui+Xach'],
    sizes: [
      { name: 'M', stock: 40 }
    ],
    colors: [
      { name: 'Nâu', code: '#8B4513', stock: 20 },
      { name: 'Đen', code: '#000000', stock: 20 }
    ],
    isFeatured: false
  }
];

const seedData = async () => {
    try {
        // Kết nối database
        await connectDB();
        console.log('✅ Đã kết nối MongoDB');

        // Xóa dữ liệu cũ
        await User.deleteMany({});
        await Category.deleteMany({});
        await Product.deleteMany({});
        console.log('🗑️  Đã xóa dữ liệu cũ');

        // Tạo users
        const hashedUsers = await Promise.all(
            users.map(async (user) => ({
                ...user,
                password: await bcrypt.hash(user.password, 10)
            }))
        );
        await User.insertMany(hashedUsers);
        console.log('👥 Đã tạo users');

        // Tạo danh mục gốc
        const createdCategories = await Category.insertMany(categories);
        console.log('📁 Đã tạo danh mục gốc');

        // Tạo danh mục con
        const categoryMap = {};
        createdCategories.forEach(cat => {
            categoryMap[cat.name] = cat._id;
        });

        const subCatsWithParent = subCategories.map(sub => ({
            ...sub,
            parent: categoryMap[sub.parent]
        }));
        const createdSubCategories = await Category.insertMany(subCatsWithParent);
        console.log('📂 Đã tạo danh mục con');

        // Map tất cả categories
        createdSubCategories.forEach(cat => {
            categoryMap[cat.name] = cat._id;
        });

        // Tạo products
        const productsWithCategory = products.map(product => ({
            ...product,
            category: categoryMap[product.category]
        }));
        await Product.insertMany(productsWithCategory);
        console.log('🛍️  Đã tạo products');

        console.log('\n✨ Seed data thành công!');
        console.log('\n📝 Thông tin đăng nhập:');
    } catch (error) {
        console.error('❌ Lỗi khi seed data:', error);
    } finally {
        mongoose.connection.close();
        console.log('🔒 Đóng kết nối MongoDB');
    }
}