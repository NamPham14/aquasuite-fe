# AQS Frontend – Package Structure

Tài liệu này mô tả cấu trúc package đề xuất cho mã nguồn Frontend của AquaSuite, trách nhiệm của từng khu vực và quy tắc tổ chức code thống nhất trong nhóm.

## 1. Cấu trúc tổng thể

```text
src/                                    # Mã nguồn Frontend AquaSuite
│
├── main.tsx                            # Entry point mount React & Redux Provider
├── App.tsx                             # Component gốc của ứng dụng React
├── index.css                           # Entry point global styles (Tailwind CSS 4)
│
├── app/                                # Cấu hình điều hướng và store toàn ứng dụng
│   ├── router.tsx                      # Khai báo URL, điều hướng và bảo vệ route
│   └── store.ts                        # Cấu hình Redux Store và RTK Query
│
├── assets/                             # Tài nguyên tĩnh được import trong mã nguồn
│   └── styles/                         # Design System toàn cục (Tailwind CSS 4)
│       ├── tokens.css                  # Semantic design tokens (@theme) & --ux-* bridge
│       └── motion.css                  # Keyframes dùng chung & prefers-reduced-motion
│
├── layouts/                            # Bố cục giao diện dùng chung
│   ├── SalesLayout.tsx                 # Bố cục trang bán hàng và tài khoản khách hàng
│   ├── ManagementLayout.tsx            # Bố cục trang quản lý cho nhân viên/chủ shop
│   ├── AuthLayout.tsx                  # Bố cục trang đăng nhập và đăng ký
│   └── index.ts                        # Export các Layout để sử dụng
│
├── pages/                              # Các màn hình tương ứng với URL
│   │
│   ├── sales/                          # Nhóm trang mua hàng dành cho khách hàng
│   │   ├── CustomerHomePage.tsx        # Trang chủ storefront
│   │   ├── ProductDetailPage.tsx       # Trang chi tiết sản phẩm
│   │   ├── CartPage.tsx                # Trang giỏ hàng
│   │   ├── CheckoutPage.tsx            # Trang đặt hàng và thanh toán
│   │   └── CheckoutResultPage.tsx      # Trang kết quả thanh toán (PayOS)
│   │
│   ├── customer/                       # Nhóm trang tự phục vụ của khách hàng đã đăng nhập
│   │   ├── CustomerProfilePage.tsx     # Hồ sơ, địa chỉ, đơn hàng và công nợ cá nhân
│   │   └── MyWarrantyTicketsPage.tsx   # Danh sách yêu cầu bảo hành của khách
│   │
│   ├── management/                     # Nhóm trang quản trị và vận hành (/app/*)
│   │   ├── DashboardPage.tsx           # Tổng quan hoạt động kinh doanh
│   │   ├── ProductsPage.tsx / ProductVariantsPage.tsx / CategoriesPage.tsx / BrandsPage.tsx / CombosPage.tsx
│   │   ├── QuotationsPage.tsx (+ Create/Detail/Edit)
│   │   ├── OrdersPage.tsx / POSOrderCreatePage.tsx / OrderDetailPage.tsx / OrderModificationRequestsPage.tsx
│   │   ├── DepositsPage.tsx            # Quản lý cọc và giữ hàng (UC-29 / UC-36)
│   │   ├── InventoryPage.tsx           # Tồn kho và ngưỡng an toàn
│   │   ├── PurchaseOrdersPage.tsx (+ Create/Detail/Edit)
│   │   ├── DeliveriesPage.tsx / DeliveryDetailPage.tsx
│   │   ├── CustomerDebtsPage.tsx / CustomerDebtDetailPage.tsx / CreditProfileApprovalsPage.tsx
│   │   ├── PaymentVerificationsPage.tsx / PaymentAllocationsPage.tsx / CodCollectionsPage.tsx
│   │   ├── WarrantyPoliciesPage.tsx / WarrantyRecordsPage.tsx / WarrantyRecordDetailPage.tsx / WarrantyTicketsPage.tsx
│   │   └── UsersPage.tsx / RolesPage.tsx / PermissionsPage.tsx / SystemInfoPage.tsx
│   │
│   ├── auth/                           # Nhóm trang xác thực người dùng
│   │   ├── LoginPage.tsx               # Trang đăng nhập
│   │   └── CustomerRegisterPage.tsx    # Trang đăng ký khách hàng (OTP email)
│   │
│   └── NotFoundPage.tsx                # Trang lỗi 404: Không tìm thấy URL
│
├── features/                           # Các module chức năng theo nghiệp vụ
│   ├── iam/                            # Xác thực, tài khoản, vai trò và phân quyền
│   ├── catalog/                        # Sản phẩm, danh mục, thương hiệu, biến thể, combo
│   ├── customer/                       # Hồ sơ khách hàng, địa chỉ, công nợ tự phục vụ
│   ├── sales/                          # Giỏ hàng, báo giá, đơn bán hàng, giữ hàng, sửa/hủy đơn
│   ├── inventory/                      # Tồn kho và kiểm soát ngưỡng an toàn
│   ├── purchasing/                     # Nhà cung cấp, đơn nhập hàng (PO) và nhập kho (GRN)
│   ├── fulfillment/                    # Phiếu xuất kho, điều phối và giao hàng
│   ├── servicedesk/                    # Chính sách bảo hành, sổ bảo hành và phiếu bảo hành
│   ├── finance/                        # Thanh toán, đối soát, phân bổ, công nợ và COD
│   └── audit/                          # Nhật ký hoạt động và lịch sử thay đổi
│
└── shared/                             # Thành phần kỹ thuật dùng chung
    │
    ├── api/                            # Hạ tầng giao tiếp REST API với Backend
    │   ├── apiBaseUrl.ts               # Resolve base URL từ env
    │   ├── baseApi.ts                  # Cấu hình RTK Query API
    │   ├── reauthBaseQuery.ts          # Xử lý refresh token khi hết hạn
    │   ├── authActions.ts              # Action đồng bộ trạng thái auth
    │   ├── apiError.ts                 # Chuẩn hóa và xử lý lỗi API
    │   ├── types.ts                    # Kiểu dữ liệu chung của API
    │   └── index.ts
    │
    ├── ui/                             # Shared UI hợp nhất (Button, Badge, FeedbackStates, ManagementPage/Table/Dialog/RowActions, AdminCommandPalette)
    ├── lib/                            # Hàm tiện ích: format tiền tệ (`money.ts`), lưu token (`tokenStorage.ts`)
    └── types/                          # Kiểu dữ liệu TypeScript dùng chung (`entity.types.ts`)
```

## 2. Cấu trúc bên trong một feature

Để nhóm code thống nhất, sử dụng `catalog` làm mẫu cho các feature khác.

```text
features/
└── catalog/                            # Module quản lý danh mục sản phẩm
    │
    ├── api/                            # Định nghĩa các API của Catalog
    │   ├── categoryApi.ts              # API CRUD danh mục
    │   └── brandApi.ts                 # API CRUD thương hiệu
    │
    ├── components/                     # Component giao diện riêng của Catalog
    │   ├── CategoryTable.tsx           # Bảng danh sách danh mục
    │   ├── CategoryForm.tsx            # Form tạo/sửa danh mục
    │   ├── BrandTable.tsx              # Bảng danh sách thương hiệu
    │   └── BrandForm.tsx               # Form tạo/sửa thương hiệu
    │
    ├── hooks/                          # Logic React riêng của Catalog
    │   └── useCategoryFilters.ts       # Quản lý tìm kiếm, lọc danh mục
    │
    ├── schemas/                        # Quy tắc kiểm tra dữ liệu đầu vào
    │   ├── category.schema.ts          # Validate dữ liệu danh mục
    │   └── brand.schema.ts             # Validate dữ liệu thương hiệu
    │
    ├── types/                          # Định nghĩa TypeScript type/interface
    │   ├── category.types.ts           # Kiểu dữ liệu danh mục
    │   └── brand.types.ts              # Kiểu dữ liệu thương hiệu
    │
    └── index.ts                        # Public exports của module Catalog
```

Nếu một feature cần quản lý trạng thái phía client phức tạp, có thể bổ sung thư mục `model/` để chứa Redux slice và selectors. Không bắt buộc tạo `model/` cho tất cả feature, đặc biệt khi dữ liệu server đã được RTK Query quản lý.

## 3. Quy tắc dành cho cả nhóm khi code

| Quy tắc | Giải thích |
| --- | --- |
| `pages` chỉ tổ chức màn hình | Không đặt toàn bộ CRUD, gọi API hoặc business logic phức tạp trong Page. |
| `features` chứa chức năng nghiệp vụ | Component, API, hook và schema của nghiệp vụ nào thì thuộc feature đó. |
| `assets` chứa tài nguyên được import | Dùng cho logo, icon, font và ảnh giao diện được Vite xử lý khi build. |
| `shared` chỉ chứa code dùng chung | Không đưa logic đặc thù như `CategoryForm` vào `shared/ui`. |
| `layouts` chỉ quản lý bố cục | Chứa Header, Sidebar, Footer và Outlet; không xử lý nghiệp vụ CRUD. |
| `app` cấu hình toàn hệ thống | Chứa Router, Redux Store, Provider và phần khởi tạo ứng dụng. |
| Không import xuyên module tùy tiện | Feature khác chỉ sử dụng public exports của module khi cần. |
| Không tạo circular dependency | `shared` không được import ngược từ `features`; các module không phụ thuộc vòng tròn. |
| Tuân thủ Design System & Shared UI | Toàn bộ Management Dashboard (`/app/*`) dùng `tokens.css`, `motion.css` và `src/shared/ui/` theo [MANAGEMENT_UI_COMPONENTS.md](MANAGEMENT_UI_COMPONENTS.md), lấy `ProductsPage` và Sidebar sáng làm chuẩn. Không tạo CSS phân tán theo page/feature, không duplicate shared component và không dựng hệ thống UI song song. |

### Phân biệt `src/assets` và `public`

- `src/assets/` chứa tài nguyên được import trực tiếp trong mã nguồn và được Vite xử lý khi build.
- `public/` chứa tài nguyên cần giữ nguyên tên hoặc được truy cập bằng URL cố định, ví dụ `/favicon.ico`.
- Ảnh sản phẩm thực tế lấy từ Backend hoặc dịch vụ lưu trữ không đặt trong `src/assets/`. Thư mục này chỉ nên chứa tài nguyên thuộc giao diện ứng dụng như logo, icon, banner mặc định và ảnh placeholder.

## 4. Ví dụ luồng xử lý thực tế

Khi nhân viên truy cập trang **Quản lý danh mục**, luồng trách nhiệm của các thành phần như sau:

```mermaid
flowchart LR
    A[app/router.tsx] --> B[ManagementLayout.tsx]
    B --> C[pages/management/CategoriesPage.tsx]
    C --> D[features/catalog/components/CategoryTable.tsx]
    D --> E[features/catalog/api/categoryApi.ts]
    E --> F[shared/api/baseApi.ts]
    F --> G[Spring Boot REST API]
```

Đây là luồng minh họa trách nhiệm của các thành phần, không phải chuỗi import bắt buộc của React. Khi thực thi, component có thể sử dụng hook do RTK Query sinh ra để lấy dữ liệu.
