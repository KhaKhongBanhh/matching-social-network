# 📸 10. HỆ THỐNG LƯU TRỮ MEDIA - CLOUDINARY

> **Mục tiêu:** Chuyển toàn bộ ảnh/video từ local disk (`server/uploads/`) sang **Cloudinary** — nền tảng cloud media miễn phí, có CDN toàn cầu, tự động tối ưu ảnh/video — để khi deploy lên internet, mọi media đều truy cập được từ bất kỳ đâu.

---

## 📋 MỤC LỤC

1. [Tại sao chọn Cloudinary?](#1-tại-sao-chọn-cloudinary)
2. [Phân tích hiện trạng hệ thống](#2-phân-tích-hiện-trạng-hệ-thống)
3. [Kiến trúc sau khi tích hợp](#3-kiến-trúc-sau-khi-tích-hợp)
4. [Bước 1 — Tạo tài khoản Cloudinary](#4-bước-1--tạo-tài-khoản-cloudinary)
5. [Bước 2 — Cài đặt SDK & cấu hình](#5-bước-2--cài-đặt-sdk--cấu-hình)
6. [Bước 3 — Tạo file cloudinary.js (utils)](#6-bước-3--tạo-file-cloudinaryjs-utils)
7. [Bước 4 — Cập nhật fileStorage.js](#7-bước-4--cập-nhật-filestoragejs)
8. [Bước 5 — Sửa Account Controller (Avatar & Cover)](#8-bước-5--sửa-account-controller-avatar--cover)
9. [Bước 6 — Kiểm tra tất cả module sử dụng media](#9-bước-6--kiểm-tra-tất-cả-module-sử-dụng-media)
10. [Bước 7 — Cập nhật .env và .env.example](#10-bước-7--cập-nhật-env-và-envexample)
11. [Bước 8 — Cập nhật index.js (xóa static serve)](#11-bước-8--cập-nhật-indexjs-xóa-static-serve)
12. [Bước 9 — Migration dữ liệu cũ (nếu có)](#12-bước-9--migration-dữ-liệu-cũ-nếu-có)
13. [Bước 10 — Test toàn bộ](#13-bước-10--test-toàn-bộ)
14. [Tối ưu nâng cao (Transformation URL)](#14-tối-ưu-nâng-cao-transformation-url)
15. [Giới hạn Free Plan & Lưu ý](#15-giới-hạn-free-plan--lưu-ý)
16. [Checklist hoàn thành](#16-checklist-hoàn-thành)

---

## 1. Tại sao chọn Cloudinary?

### So sánh các giải pháp phổ biến

| Tiêu chí | Local Disk | AWS S3 | Google Cloud Storage | **Cloudinary** |
|---|---|---|---|---|
| **Độ khó setup** | ✅ Rất dễ | ❌ Phức tạp | ❌ Phức tạp | ✅ **Rất dễ** |
| **Free tier** | N/A | 5GB / 12 tháng | 5GB / 90 ngày | ✅ **25 credits/tháng vĩnh viễn** |
| **CDN tích hợp** | ❌ Không | ❌ Phải thêm CloudFront | ❌ Phải thêm Cloud CDN | ✅ **Có sẵn** |
| **Tự động resize/compress** | ❌ Phải tự code | ❌ Phải dùng Lambda | ❌ Phải dùng Cloud Functions | ✅ **Có sẵn (URL params)** |
| **Cần thẻ tín dụng** | Không | ✅ Cần | ✅ Cần | ❌ **Không cần** |
| **SDK Node.js** | N/A | Có | Có | ✅ **Rất đơn giản** |
| **Phù hợp đồ án** | ❌ Mất file khi deploy | Quá phức tạp | Quá phức tạp | ✅ **Hoàn hảo** |

### Cloudinary Free Plan bao gồm:
- **25 credits/tháng** (≈ 25GB storage HOẶC 25GB bandwidth HOẶC 25.000 transformations)
- **Upload tối đa:** 10MB/ảnh, 100MB/video
- **CDN toàn cầu** (Akamai) — tải nhanh ở mọi nơi
- **Tự động tối ưu:** chuyển WebP/AVIF, resize, compress
- **Không cần thẻ tín dụng**

> 💡 **Kết luận:** Với đồ án tốt nghiệp, Cloudinary là lựa chọn **dễ nhất, nhanh nhất, không tốn tiền**, và vẫn đủ mạnh cho production.

---

## 2. Phân tích hiện trạng hệ thống

### 2.1. Cách lưu trữ media hiện tại

| Module | File/Route | Cách lưu hiện tại | Vấn đề |
|---|---|---|---|
| **Avatar** | `account.controller.js` → `updateAvatar()` | ❌ **Base64 encode** trực tiếp | Rất nặng DB, chậm load |
| **Cover** | `account.controller.js` → `updateCover()` | ❌ **Base64 encode** trực tiếp | Rất nặng DB, chậm load |
| **Post Media** | `post.service.js` → `createPost()` | ⚠️ Local disk (`saveFiles('posts')`) | Mất khi deploy |
| **Story** | `story.service.js` → `createStory()` | ⚠️ Local disk (`saveFile('stories')`) | Mất khi deploy |
| **Dating Media** | `datingProfile.service.js` → `upsertProfile()` | ⚠️ Local disk (`saveFiles('dating')`) | Mất khi deploy |
| **Chat Media** | `conversation.routes.js` → `sendMediaMessage` | ⚠️ Local disk (`saveFiles('messages')`) | Mất khi deploy |

### 2.2. Kiến trúc fileStorage.js hiện tại (điểm mấu chốt!)

File `server/utils/fileStorage.js` đã được thiết kế rất tốt với comment:

```
Khi chuyển sang cloud storage (S3, Cloudinary,...) chỉ cần thay đổi
nội dung của saveFile/deleteFile, các service gọi tới không cần sửa.
```

**→ Nghĩa là:** Chỉ cần sửa `fileStorage.js` + fix Avatar/Cover controller = **XONG!**  
Tất cả các service (Post, Story, Dating, Conversation) đã gọi qua `saveFile()`/`deleteFile()` nên **không cần sửa gì thêm**.

### 2.3. Flow upload hiện tại

```
Client (FormData) → Multer (memory) → req.file(s).buffer
                                           ↓
                                    fileStorage.saveFile()
                                           ↓
                                    server/uploads/xxx.jpg  ← LOCAL DISK
                                           ↓
                                    URL: /uploads/posts/abc.jpg  ← CHỈ HOẠT ĐỘNG LOCAL
```

### 2.4. Flow upload SAU KHI tích hợp Cloudinary

```
Client (FormData) → Multer (memory) → req.file(s).buffer
                                           ↓
                                    fileStorage.saveFile()
                                           ↓
                                    Cloudinary API (upload buffer)
                                           ↓
                                    URL: https://res.cloudinary.com/xxx/image/upload/v123/posts/abc.jpg
                                           ↑
                                    CDN TOÀN CẦU — TRUY CẬP TỪ BẤT KỲ ĐÂU
```

---

## 3. Kiến trúc sau khi tích hợp

```
┌─────────────┐     multipart/form-data      ┌──────────────┐
│   Client     │ ──────────────────────────→  │  Express +   │
│  (React)     │                              │  Multer      │
└─────────────┘                              │  (memory)    │
                                              └──────┬───────┘
                                                     │ buffer
                                              ┌──────▼───────┐
                                              │ fileStorage.  │
                                              │ saveFile()    │
                                              └──────┬───────┘
                                                     │ upload_stream
                                              ┌──────▼───────┐
                                              │  Cloudinary   │
                                              │  Cloud API    │
                                              └──────┬───────┘
                                                     │ secure_url
                                              ┌──────▼───────┐
                                              │  PostgreSQL   │
                                              │  (lưu URL)    │
                                              └──────────────┘
                                              
      Khi client cần hiển thị ảnh:
      
┌─────────────┐   GET https://res.cloudinary.com/...   ┌──────────────┐
│   Client     │ ────────────────────────────────────→  │  Cloudinary  │
│  (React)     │ ←────────────────────────────────────  │  CDN (Akamai)│
└─────────────┘        optimized image/video           └──────────────┘
```

---

## 4. Bước 1 — Tạo tài khoản Cloudinary

### 4.1. Đăng ký

1. Truy cập: **https://cloudinary.com/users/register/free**
2. Đăng ký bằng **email** hoặc **GitHub/Google**
3. Chọn **Free Plan** (không cần thẻ tín dụng)
4. Xác nhận email

### 4.2. Lấy thông tin API

Sau khi đăng nhập, vào **Dashboard** sẽ thấy:

```
Cloud Name:  your_cloud_name
API Key:     123456789012345
API Secret:  your_api_secret_here
```

> ⚠️ **QUAN TRỌNG:** `API Secret` phải giữ bí mật tuyệt đối. Không commit vào Git!

### 4.3. Tạo Upload Preset (khuyến nghị)

1. Vào **Settings → Upload**
2. Scroll xuống **Upload presets**
3. Click **Add upload preset**
4. Cấu hình:
   - **Signing Mode:** `Signed`
   - **Folder:** để trống (sẽ set trong code)
   - **Incoming Transformation:** 
     - Quality: `auto`
     - Format: `auto`
5. **Save**

---

## 5. Bước 2 — Cài đặt SDK & cấu hình

### 5.1. Cài đặt package

```bash
cd server
npm install cloudinary
```

> **Lưu ý:** Chỉ cần package `cloudinary`. KHÔNG cần `multer-storage-cloudinary` vì ta đã có multer memory storage và sẽ upload thủ công qua `upload_stream` (linh hoạt hơn).

### 5.2. Thêm biến môi trường vào `.env`

```env
# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your_api_secret_here
```

---

## 6. Bước 3 — Tạo file cloudinary.js (utils)

Tạo file **`server/utils/cloudinary.js`**:

```javascript
/**
 * Cấu hình & helper cho Cloudinary.
 * Dùng nội bộ bởi fileStorage.js — các module khác KHÔNG import trực tiếp.
 */
const { v2: cloudinary } = require('cloudinary');
const { Readable } = require('stream');

// ===== CẤU HÌNH =====
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true, // Luôn dùng HTTPS
});

/**
 * Upload buffer lên Cloudinary
 * @param {Buffer} buffer     - File buffer từ multer
 * @param {string} folder     - Thư mục trên Cloudinary (posts, stories, dating, avatars,...)
 * @param {string} resourceType - 'image' hoặc 'video'
 * @returns {Promise<{ url: string, publicId: string }>}
 */
const uploadBuffer = (buffer, folder, resourceType = 'auto') => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `msn/${folder}`,        // msn = matching-social-network
        resource_type: resourceType,     // auto detect image/video
        quality: 'auto',                 // Tự động tối ưu chất lượng
        fetch_format: 'auto',            // Tự động chọn format tốt nhất (WebP/AVIF)
        transformation: [
          { quality: 'auto', fetch_format: 'auto' },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          url: result.secure_url,        // URL HTTPS qua CDN
          publicId: result.public_id,    // ID để xóa sau này
        });
      },
    );

    // Chuyển buffer thành stream và pipe vào Cloudinary
    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);
    readable.pipe(uploadStream);
  });
};

/**
 * Xóa 1 file trên Cloudinary theo public_id
 * @param {string} publicId
 * @param {string} resourceType - 'image' hoặc 'video'
 */
const deleteByPublicId = async (publicId, resourceType = 'image') => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    console.error(`[Cloudinary] Không thể xóa ${publicId}:`, error.message);
  }
};

/**
 * Trích xuất public_id từ Cloudinary URL
 * VD: https://res.cloudinary.com/xxx/image/upload/v123/msn/posts/abc.jpg
 *   → public_id = "msn/posts/abc"
 * @param {string} url
 * @returns {string|null}
 */
const extractPublicId = (url) => {
  if (!url || !url.includes('res.cloudinary.com')) return null;
  try {
    // URL format: .../upload/v<number>/<public_id>.<ext>
    const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.\w+$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};

/**
 * Xác định resource_type từ URL Cloudinary
 * @param {string} url
 * @returns {'image'|'video'}
 */
const getResourceType = (url) => {
  if (!url) return 'image';
  return url.includes('/video/upload/') ? 'video' : 'image';
};

module.exports = {
  cloudinary,
  uploadBuffer,
  deleteByPublicId,
  extractPublicId,
  getResourceType,
};
```

---

## 7. Bước 4 — Cập nhật fileStorage.js

Đây là bước **quan trọng nhất**. Thay thế toàn bộ nội dung `server/utils/fileStorage.js`:

```javascript
/**
 * Lưu trữ file upload qua Cloudinary (cloud storage + CDN).
 *
 * Interface giữ nguyên: saveFile/saveFiles/deleteFile/deleteFiles
 * → Các service (Post, Story, Dating, Conversation) KHÔNG CẦN SỬA.
 *
 * Ở môi trường dev không có Cloudinary config → fallback về local disk.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const fsp = fs.promises;

// ===== Cloudinary (nếu đã cấu hình) =====
let cloudinaryUtils = null;
const useCloudinary = !!(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (useCloudinary) {
  cloudinaryUtils = require('./cloudinary');
  console.log('☁️  FileStorage: Sử dụng Cloudinary');
} else {
  console.log('📁 FileStorage: Sử dụng local disk (thiếu cấu hình Cloudinary)');
}

// ===== Local fallback constants =====
const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');
const PUBLIC_PREFIX = '/uploads';

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/mpeg': '.mpeg',
  'video/quicktime': '.mov',
};

/**
 * Xác định loại media từ mimetype
 * @param {string} mimetype
 * @returns {'IMAGE'|'VIDEO'}
 */
const getMediaType = (mimetype) => (mimetype && mimetype.startsWith('image/') ? 'IMAGE' : 'VIDEO');

// ==========================================================
// SAVE FILE
// ==========================================================

/**
 * Lưu 1 file (multer memory storage)
 * @param {object} file   - req.file từ multer (có buffer, mimetype, originalname)
 * @param {string} folder - Thư mục con (posts, stories, dating, avatars, messages)
 * @returns {Promise<{url: string, type: 'IMAGE'|'VIDEO'}>}
 */
const saveFile = async (file, folder) => {
  const type = getMediaType(file.mimetype);

  // ===== CLOUDINARY =====
  if (useCloudinary && cloudinaryUtils) {
    const resourceType = type === 'IMAGE' ? 'image' : 'video';
    const { url } = await cloudinaryUtils.uploadBuffer(file.buffer, folder, resourceType);
    return { url, type };
  }

  // ===== LOCAL FALLBACK =====
  const dir = path.join(UPLOAD_ROOT, folder);
  await fsp.mkdir(dir, { recursive: true });

  const ext = EXT_BY_MIME[file.mimetype]
    || path.extname(file.originalname || '').toLowerCase()
    || '';
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;

  await fsp.writeFile(path.join(dir, filename), file.buffer);

  return {
    url: `${PUBLIC_PREFIX}/${folder}/${filename}`,
    type,
  };
};

/**
 * Lưu nhiều file. Nếu 1 file lỗi -> xóa các file đã lưu trước đó.
 * @param {object[]} files
 * @param {string} folder
 */
const saveFiles = async (files = [], folder) => {
  const saved = [];
  try {
    for (const file of files) {
      saved.push(await saveFile(file, folder));
    }
    return saved;
  } catch (error) {
    await deleteFiles(saved.map((f) => f.url));
    throw error;
  }
};

// ==========================================================
// DELETE FILE
// ==========================================================

/**
 * Xóa 1 file đã upload theo URL.
 * - Nếu URL là Cloudinary → xóa trên cloud
 * - Nếu URL là local (/uploads/...) → xóa file trên disk
 * - URL bên ngoài (mock data, data URL,...) → bỏ qua
 * @param {string} url
 */
const deleteFile = async (url) => {
  if (!url || typeof url !== 'string') return;

  // ===== CLOUDINARY URL =====
  if (url.includes('res.cloudinary.com') && cloudinaryUtils) {
    const publicId = cloudinaryUtils.extractPublicId(url);
    if (publicId) {
      const resourceType = cloudinaryUtils.getResourceType(url);
      await cloudinaryUtils.deleteByPublicId(publicId, resourceType);
    }
    return;
  }

  // ===== LOCAL URL =====
  if (!url.startsWith(`${PUBLIC_PREFIX}/`)) return;

  const relativePath = url.slice(PUBLIC_PREFIX.length + 1);
  const filePath = path.resolve(UPLOAD_ROOT, relativePath);

  // Chống path traversal
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) return;

  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`[FileStorage] Không thể xóa file ${url}:`, error.message);
    }
  }
};

/**
 * Xóa nhiều file
 * @param {string[]} urls
 */
const deleteFiles = async (urls = []) => {
  await Promise.all(urls.map(deleteFile));
};

module.exports = {
  UPLOAD_ROOT,
  PUBLIC_PREFIX,
  getMediaType,
  saveFile,
  saveFiles,
  deleteFile,
  deleteFiles,
};
```

### Giải thích thiết kế:

1. **Backward compatible:** Interface giữ nguyên 100% → các service không cần sửa
2. **Auto-detect:** Nếu có biến `CLOUDINARY_*` trong `.env` → dùng cloud. Không có → fallback local
3. **Delete thông minh:** Tự nhận biết URL Cloudinary vs local để xóa đúng nơi
4. **Rollback an toàn:** `saveFiles()` vẫn xóa file đã upload nếu transaction lỗi

---

## 8. Bước 5 — Sửa Account Controller (Avatar & Cover)

File **`server/modules/account/controllers/account.controller.js`** hiện tại đang dùng **base64** rất tệ. Cần sửa lại:

### Trước (❌ Base64 — RẤT TỆ):

```javascript
const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    return ApiResponse.error(res, 400, 'Vui lòng chọn file ảnh');
  }
  // TODO: Upload file lên cloud storage và lấy URL
  const avatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
  const data = await AccountService.updateAvatar(req.user.userId, avatarUrl);
  return ApiResponse.success(res, 200, 'Cập nhật avatar thành công.', data);
});
```

### Sau (✅ Dùng fileStorage → Cloudinary):

```javascript
const { saveFile, deleteFile } = require('../../../utils/fileStorage');

const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    return ApiResponse.error(res, 400, 'Vui lòng chọn file ảnh');
  }

  // Lấy avatar cũ để xóa sau khi upload thành công
  const currentUser = await AccountService.getMyProfile(req.user.accountId);
  const oldAvatarUrl = currentUser.user?.avatar_url;

  // Upload lên Cloudinary (hoặc local) qua fileStorage
  const { url: avatarUrl } = await saveFile(req.file, 'avatars');

  const data = await AccountService.updateAvatar(req.user.userId, avatarUrl);

  // Xóa avatar cũ (nếu có) — không await để không block response
  if (oldAvatarUrl) {
    deleteFile(oldAvatarUrl).catch(() => {});
  }

  return ApiResponse.success(res, 200, 'Cập nhật avatar thành công.', data);
});

const updateCover = asyncHandler(async (req, res) => {
  if (!req.file) {
    return ApiResponse.error(res, 400, 'Vui lòng chọn file ảnh');
  }

  const currentUser = await AccountService.getMyProfile(req.user.accountId);
  const oldCoverUrl = currentUser.user?.cover_url;

  const { url: coverUrl } = await saveFile(req.file, 'covers');

  const data = await AccountService.updateCover(req.user.userId, coverUrl);

  if (oldCoverUrl) {
    deleteFile(oldCoverUrl).catch(() => {});
  }

  return ApiResponse.success(res, 200, 'Cập nhật ảnh bìa thành công.', data);
});
```

---

## 9. Bước 6 — Kiểm tra tất cả module sử dụng media

Các module sau đã gọi qua `fileStorage.saveFile()`/`saveFiles()` → **KHÔNG CẦN SỬA:**

### ✅ Post (đã OK — không cần sửa)
```
File: server/modules/content/services/post.service.js
- createPost()  → saveFiles(files, 'posts')     ✅
- updatePost()  → saveFiles(files, 'posts')     ✅
- updatePost()  → deleteFiles(mediaToRemove)     ✅
```

### ✅ Story (đã OK — không cần sửa)
```
File: server/modules/content/services/story.service.js
- createStory()  → saveFile(file, 'stories')    ✅
- deleteStory()  → deleteFile(story.media_url)   ✅
```

### ✅ Dating (đã OK — không cần sửa)
```
File: server/modules/dating/services/datingProfile.service.js
- upsertProfile() → saveFiles(files, 'dating')   ✅
- deleteMedia()   → deleteFile(media.url)         ✅
```

### ✅ Conversation (kiểm tra)
```
File: server/modules/conversation/services/conversation.service.js
- sendMediaMessage() → saveFiles(files, 'messages')  ✅ (nếu đã dùng saveFiles)
```

### ⚠️ Avatar & Cover (CẦN SỬA — xem Bước 5)
```
File: server/modules/account/controllers/account.controller.js
- updateAvatar() → ❌ base64 → SỬA thành saveFile(file, 'avatars')
- updateCover()  → ❌ base64 → SỬA thành saveFile(file, 'covers')
```

---

## 10. Bước 7 — Cập nhật .env và .env.example

### File `.env` (giá trị thật — KHÔNG commit Git):

```env
# ===== Cloudinary =====
CLOUDINARY_CLOUD_NAME=your_actual_cloud_name
CLOUDINARY_API_KEY=your_actual_api_key
CLOUDINARY_API_SECRET=your_actual_api_secret
```

### Tạo file `.env.example` (commit Git cho team):

```env
# ===== Cloudinary (Media Storage) =====
# Đăng ký miễn phí tại: https://cloudinary.com/users/register/free
# Lấy thông tin tại: Dashboard → Account Details
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### Thêm vào `.gitignore` (nếu chưa có):

```
# Uploads (không cần nữa khi dùng Cloudinary)
server/uploads/
```

---

## 11. Bước 8 — Cập nhật index.js (xóa static serve)

Trong `server/index.js`, phần serve static files **có thể giữ lại** (cho fallback local) hoặc wrap trong điều kiện:

```javascript
// ===== STATIC FILES (chỉ cần khi KHÔNG dùng Cloudinary) =====
if (!process.env.CLOUDINARY_CLOUD_NAME) {
  app.use('/uploads', (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  }, express.static(UPLOAD_ROOT, { maxAge: '7d', index: false }));
}
```

> 💡 **Khuyến nghị:** Giữ nguyên static serve cho môi trường dev không có Cloudinary. Khi deploy production chỉ cần đảm bảo có biến Cloudinary trong `.env`.

---

## 12. Bước 9 — Migration dữ liệu cũ (nếu có)

Nếu đã có dữ liệu media cũ lưu local hoặc base64, tạo script migration:

### File `server/scripts/migrate-media-to-cloudinary.js`:

```javascript
/**
 * Script một lần: upload tất cả media local/base64 lên Cloudinary
 * Chạy: node server/scripts/migrate-media-to-cloudinary.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const fs = require('fs');
const path = require('path');
const { uploadBuffer } = require('../utils/cloudinary');

// Khởi tạo Sequelize & Models
const { sequelize, models } = require('../utils/modelRegistry');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

const migrateUrl = async (currentUrl, folder) => {
  if (!currentUrl) return null;

  // Đã là Cloudinary URL → bỏ qua
  if (currentUrl.includes('res.cloudinary.com')) return currentUrl;

  // Base64 → decode và upload
  if (currentUrl.startsWith('data:')) {
    const match = currentUrl.match(/^data:(.+?);base64,(.+)$/);
    if (!match) return currentUrl;

    const [, mimetype, base64Data] = match;
    const buffer = Buffer.from(base64Data, 'base64');
    const resourceType = mimetype.startsWith('image/') ? 'image' : 'video';
    const { url } = await uploadBuffer(buffer, folder, resourceType);
    console.log(`  ✅ Base64 → ${url}`);
    return url;
  }

  // Local URL (/uploads/...) → đọc file và upload
  if (currentUrl.startsWith('/uploads/')) {
    const filePath = path.join(UPLOAD_ROOT, currentUrl.replace('/uploads/', ''));
    if (!fs.existsSync(filePath)) {
      console.log(`  ⚠️ File không tồn tại: ${filePath}`);
      return currentUrl;
    }

    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const resourceType = ['.mp4', '.mov', '.mpeg'].includes(ext) ? 'video' : 'image';
    const { url } = await uploadBuffer(buffer, folder, resourceType);
    console.log(`  ✅ Local → ${url}`);
    return url;
  }

  // URL khác (mock, external) → giữ nguyên
  return currentUrl;
};

const migrate = async () => {
  console.log('🚀 Bắt đầu migration media...\n');

  const { User, PostMedia, DatingMedia } = models;

  // 1. Migrate Avatar & Cover
  console.log('📸 Migrating avatars & covers...');
  const users = await User.findAll({
    where: {
      [require('sequelize').Op.or]: [
        { avatar_url: { [require('sequelize').Op.ne]: null } },
        { cover_url: { [require('sequelize').Op.ne]: null } },
      ],
    },
  });

  for (const user of users) {
    console.log(`  User: ${user.user_id}`);
    const updates = {};
    if (user.avatar_url) updates.avatar_url = await migrateUrl(user.avatar_url, 'avatars');
    if (user.cover_url) updates.cover_url = await migrateUrl(user.cover_url, 'covers');
    await user.update(updates);
  }

  // 2. Migrate Post Media
  console.log('\n📝 Migrating post media...');
  const postMedia = await PostMedia.findAll();
  for (const media of postMedia) {
    const newUrl = await migrateUrl(media.url, 'posts');
    if (newUrl !== media.url) await media.update({ url: newUrl });
  }

  // 3. Migrate Dating Media
  console.log('\n💕 Migrating dating media...');
  const datingMedia = await DatingMedia.findAll();
  for (const media of datingMedia) {
    const newUrl = await migrateUrl(media.url, 'dating');
    if (newUrl !== media.url) await media.update({ url: newUrl });
  }

  console.log('\n✅ Migration hoàn tất!');
  await sequelize.close();
};

migrate().catch((err) => {
  console.error('❌ Migration lỗi:', err);
  process.exit(1);
});
```

---

## 13. Bước 10 — Test toàn bộ

### 13.1. Test nhanh bằng Postman/Thunder Client

| # | Test Case | Method | Endpoint | Body | Expected |
|---|-----------|--------|----------|------|----------|
| 1 | Upload avatar | `PUT` | `/api/v1/account/me/avatar` | `form-data: avatar=<file>` | URL bắt đầu bằng `https://res.cloudinary.com/...` |
| 2 | Upload cover | `PUT` | `/api/v1/account/me/cover` | `form-data: cover=<file>` | URL Cloudinary |
| 3 | Tạo post có ảnh | `POST` | `/api/v1/posts` | `form-data: media=<files>, content=test` | Media URLs là Cloudinary |
| 4 | Tạo story | `POST` | `/api/v1/stories` | `form-data: media=<file>` | URL Cloudinary |
| 5 | Upload dating photos | `PUT` | `/api/v1/dating/profile` | `form-data: media=<files>` | URLs Cloudinary |
| 6 | Gửi ảnh trong chat | `POST` | `/api/v1/conversations/:id/messages/media` | `form-data: files=<file>` | URL Cloudinary |
| 7 | Xóa post có ảnh | `DELETE` | `/api/v1/posts/:postId` | — | Ảnh bị xóa trên Cloudinary |
| 8 | Đổi avatar mới | `PUT` | `/api/v1/account/me/avatar` | `form-data: avatar=<new_file>` | Avatar cũ bị xóa trên cloud |
| 9 | Mở URL trên browser | — | Copy URL từ response | — | Ảnh hiển thị bình thường |
| 10 | File quá lớn (>10MB) | `PUT` | `/api/v1/account/me/avatar` | `form-data: avatar=<big_file>` | Lỗi 400 |

### 13.2. Kiểm tra trên Cloudinary Dashboard

1. Đăng nhập https://cloudinary.com
2. Vào **Media Library**
3. Kiểm tra thư mục `msn/` đã có các subfolder: `avatars`, `covers`, `posts`, `stories`, `dating`, `messages`
4. Click vào ảnh → kiểm tra URL, kích thước, format

### 13.3. Test CDN

```bash
# Copy URL từ response, ví dụ:
curl -I "https://res.cloudinary.com/your_cloud/image/upload/v123/msn/avatars/abc.jpg"

# Expected headers:
# HTTP/2 200
# content-type: image/webp    ← Tự động chuyển format tối ưu
# x-cache: Hit from cloudfront ← CDN cache hit
```

---

## 14. Tối ưu nâng cao (Transformation URL)

Cloudinary cho phép **biến đổi ảnh/video qua URL** mà không cần code thêm:

### 14.1. Resize ảnh avatar (hiển thị nhỏ → tiết kiệm bandwidth)

```javascript
// URL gốc:
// https://res.cloudinary.com/xxx/image/upload/v123/msn/avatars/abc.jpg

// Thêm transformation vào URL:
// https://res.cloudinary.com/xxx/image/upload/w_150,h_150,c_fill,g_face/v123/msn/avatars/abc.jpg
//                                                ↑ width=150, height=150, crop=fill, gravity=face (tự detect khuôn mặt)
```

### 14.2. Helper function cho Frontend

Có thể tạo utility function ở frontend:

```javascript
// client/src/utils/cloudinaryUrl.js

/**
 * Thêm transformation vào Cloudinary URL
 * @param {string} url - Original Cloudinary URL
 * @param {object} options - { width, height, crop, quality }
 * @returns {string} Transformed URL
 */
export const transformUrl = (url, { width, height, crop = 'fill', quality = 'auto' } = {}) => {
  if (!url || !url.includes('res.cloudinary.com')) return url;

  const transforms = [];
  if (width) transforms.push(`w_${width}`);
  if (height) transforms.push(`h_${height}`);
  if (crop) transforms.push(`c_${crop}`);
  transforms.push(`q_${quality}`);
  transforms.push('f_auto'); // auto format

  const transformStr = transforms.join(',');
  return url.replace('/upload/', `/upload/${transformStr}/`);
};

// Sử dụng:
// Avatar nhỏ: transformUrl(user.avatar_url, { width: 40, height: 40 })
// Avatar trung: transformUrl(user.avatar_url, { width: 150, height: 150 })
// Ảnh post thumbnail: transformUrl(media.url, { width: 400, height: 300 })
// Ảnh post full: transformUrl(media.url, { width: 1200 })
// Cover image: transformUrl(user.cover_url, { width: 1200, height: 400 })
```

### 14.3. Kích thước khuyến nghị

| Loại | Kích thước | Transformation |
|------|-----------|----------------|
| Avatar nhỏ (list, comment) | 40×40 | `w_40,h_40,c_fill,g_face` |
| Avatar trung (profile card) | 150×150 | `w_150,h_150,c_fill,g_face` |
| Avatar lớn (profile page) | 300×300 | `w_300,h_300,c_fill,g_face` |
| Cover image | 1200×400 | `w_1200,h_400,c_fill` |
| Post thumbnail | 400×300 | `w_400,h_300,c_fill` |
| Post full | width 1200 | `w_1200,c_limit` |
| Story | 1080×1920 | `w_1080,h_1920,c_fill` |
| Dating photo | 600×800 | `w_600,h_800,c_fill` |
| Chat image thumb | 300×300 | `w_300,h_300,c_limit` |

---

## 15. Giới hạn Free Plan & Lưu ý

### 15.1. Giới hạn cần biết

| Tài nguyên | Giới hạn Free |
|-----------|--------------|
| Credits / tháng | 25 |
| Storage | ~25GB (1 credit = 1GB) |
| Bandwidth | ~25GB (1 credit = 1GB) |
| Transformations | ~25.000 (1 credit = 1000) |
| Max file size (image) | 10MB |
| Max file size (video) | 100MB |
| Max image megapixels | 25 MP |
| Max video duration | 12 giờ (free) |

### 15.2. Mẹo tiết kiệm credits

1. **Dùng `quality: auto`** → Cloudinary tự chọn chất lượng tối ưu, giảm dung lượng 50-70%
2. **Dùng `fetch_format: auto`** → tự động serve WebP/AVIF cho browser hỗ trợ
3. **Validate kích thước trước khi upload** → middleware multer đã giới hạn 10MB
4. **Xóa media không dùng** → đã implement trong deleteFile()
5. **Cache transformation** → Cloudinary tự cache, transformation chỉ tính 1 lần

### 15.3. Nếu hết credits

- Tháng sau tự reset
- Ảnh/video đã upload **KHÔNG bị xóa**
- Chỉ bị chặn upload mới và transformation mới
- Ảnh đã cache trên CDN vẫn hiển thị bình thường

### 15.4. Bảo mật

1. **KHÔNG bao giờ** commit `CLOUDINARY_API_SECRET` lên Git
2. Thêm vào `.gitignore`:
   ```
   .env
   server/uploads/
   ```
3. Trên production, set biến môi trường qua hosting platform (Render, Railway, Heroku,...)

---

## 16. Checklist hoàn thành

### Checklist các bước cần làm:

- [ ] **Bước 1:** Tạo tài khoản Cloudinary và lấy API credentials
- [ ] **Bước 2:** Cài package `cloudinary` (`npm install cloudinary`)
- [ ] **Bước 3:** Tạo file `server/utils/cloudinary.js`
- [ ] **Bước 4:** Cập nhật `server/utils/fileStorage.js` (thay thế toàn bộ)
- [ ] **Bước 5:** Sửa `account.controller.js` (avatar & cover — bỏ base64)
- [ ] **Bước 6:** Kiểm tra các module khác (Post, Story, Dating, Conversation — không cần sửa)
- [ ] **Bước 7:** Thêm biến Cloudinary vào `.env` và tạo `.env.example`
- [ ] **Bước 8:** Cập nhật `index.js` (conditional static serve)
- [ ] **Bước 9:** Chạy migration script (nếu có dữ liệu cũ)
- [ ] **Bước 10:** Test toàn bộ 10 test cases

### Checklist kiểm tra sau khi xong:

- [ ] Upload avatar → URL Cloudinary ✅
- [ ] Upload cover → URL Cloudinary ✅
- [ ] Tạo post có ảnh → URLs Cloudinary ✅
- [ ] Tạo story → URL Cloudinary ✅
- [ ] Upload dating photos → URLs Cloudinary ✅
- [ ] Gửi ảnh trong chat → URL Cloudinary ✅
- [ ] Xóa media → file bị xóa trên Cloudinary ✅
- [ ] Mở URL trên browser khác → ảnh hiển thị bình thường ✅
- [ ] File quá lớn → trả lỗi 400 ✅
- [ ] Không có cấu hình Cloudinary → fallback local disk ✅

---

## Tóm tắt các file cần tạo/sửa

| # | File | Hành động |
|---|------|----------|
| 1 | `server/utils/cloudinary.js` | **TẠO MỚI** |
| 2 | `server/utils/fileStorage.js` | **THAY THẾ TOÀN BỘ** |
| 3 | `server/modules/account/controllers/account.controller.js` | **SỬA** updateAvatar + updateCover |
| 4 | `server/.env` | **THÊM** 3 biến CLOUDINARY_* |
| 5 | `server/.env.example` | **TẠO MỚI** (hoặc thêm vào) |
| 6 | `server/index.js` | **SỬA NHỎ** (optional: conditional static) |
| 7 | `server/scripts/migrate-media-to-cloudinary.js` | **TẠO MỚI** (optional: migration) |
| 8 | `client/src/utils/cloudinaryUrl.js` | **TẠO MỚI** (optional: frontend transform) |

> **Tổng cộng:** Chỉ cần sửa **3 file chính** (cloudinary.js, fileStorage.js, account.controller.js) + cấu hình `.env` là đã hoàn thành việc chuyển toàn bộ media lên cloud!

