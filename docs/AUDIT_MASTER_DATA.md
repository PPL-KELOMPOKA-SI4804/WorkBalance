# Laporan Audit Keamanan & Kualitas Kode Berkala: Modul Master Data (PBI-01, PBI-02, PBI-12)

**Tanggal Audit:** 10 Desember 2026 (Baseline) - 13 Desember 2026 (Final)  
**Cabang Git:** `malfin` (`9451207` -> `a74e84d`)  
**Cakupan Modul:**
- **PBI-01 (`PPLA-1`):** Pegawai (`/api/v1/employees`) & Jenis Kepegawaian (`/api/v1/employment-types`) - FR-02, FR-05
- **PBI-02 (`PPLA-2`):** Departemen (`/api/v1/departments`) - FR-03
- **PBI-12 (`PPLA-12`):** Jabatan/Posisi (`/api/v1/positions`) - FR-04

**Acuan Standar:** `AGENTS.md`, `PRD.md`, `ARCHITECTURE.md` (v1.1), `DESIGN.md` (v4.0)

---

## 1. Ringkasan Eksekutif & Hasil Baseline Tooling

Audit statis dan peninjauan kode dilakukan pada lapisan **Backend (`backend/`)** dan **Frontend (`frontend/`)** untuk seluruh file yang terkait dengan Master Data.

### Hasil Eksekusi Pengujian Baseline (Sebelum Perbaikan)
1. **Laravel Pint (`php vendor/bin/pint --test`):** **GAGAL** pada 6 file:
   - Terkait cakupan Master Data: `routes/api.php` (`ordered_imports`), `tests/Feature/Pbi01EmployeeManagementTest.php` (`no_unused_imports`).
   - File lain di luar cakupan Master Data: `app/Services/DecentWorkScoreService.php`, `app/Services/RecommendationEngine.php`, `app/Services/ReportGeneratorService.php`, `tests/Feature/MidSizeCompanySeederTest.php`.
2. **PHPUnit (`php artisan test`):** `105` tests, **`103` passed**, **`2` failed**:
   - Seluruh pengujian Master Data (**PBI-01**, **PBI-02**, **PBI-12**) serta `JwtAuthenticationTest` lulus.
   - 2 kegagalan berasal dari `Tests\Feature\Pbi10ManagerDashboardTest` (`test_dashboard_calculates_high_workload_risk_and_pp35_override_accurately` dan `test_dashboard_handles_full_week_approved_leave_without_division_by_zero`) di luar cakupan PBI-01/02/12.
3. **Frontend Production Build (`npm run build`):** **SUKSES** (`3560 modules transformed`, selesai dalam `20.18s`).

---

## 2. Daftar File yang Diaudit

### Backend (`backend/`)
- **Migrations:** `database/migrations/0001_01_01_000000_create_users_table.php`
- **Models:** `app/Models/UserAccount.php`, `Employee.php`, `EmploymentType.php`, `Department.php`, `Position.php`
- **Middleware & Bootstrap:** `app/Http/Middleware/RoleMiddleware.php`, `bootstrap/app.php`, `routes/api.php`
- **FormRequests:** `StoreEmployeeRequest.php`, `UpdateEmployeeRequest.php`, `StoreEmploymentTypeRequest.php`, `UpdateEmploymentTypeRequest.php`, `StoreDepartmentRequest.php`, `UpdateDepartmentRequest.php`, `StorePositionRequest.php`, `UpdatePositionRequest.php`
- **Services:** `EmployeeService.php`, `EmploymentTypeService.php`, `DepartmentService.php`, `PositionService.php`
- **Controllers:** `EmployeeController.php`, `EmploymentTypeController.php`, `DepartmentController.php`, `PositionController.php`, `MasterLookupController.php`
- **Tests:** `Pbi01EmployeeManagementTest.php`, `Pbi02DepartmentManagementTest.php`, `Pbi12PositionManagementTest.php`

### Frontend (`frontend/`)
- **Routing, Auth & Shell:** `src/App.jsx`, `src/lib/navigation.js`, `src/context/AuthContext.jsx`, `src/context/RoleRouteGuard.jsx`, `src/components/AppShell.jsx`
- **Services:** `src/services/api.js`, `src/services/employeeService.js`, `src/services/departmentService.js`, `src/services/positionService.js`
- **Pages:** `src/pages/admin/EmployeesPage.jsx`, `src/pages/admin/DepartmentsPage.jsx`, `src/pages/admin/PositionsPage.jsx`
- **Komponen Bersama:** `src/components/workbalance/DataTable.jsx`, `FormSheet.jsx`, `ConfirmDialog.jsx`, `KpiStatCard.jsx`, `StatusBadge.jsx`

---

## 3. Daftar Temuan Terklasifikasi

### A. Security (Keamanan & RBAC)

| ID | Keparahan | Lokasi | Temuan | Risiko | Rencana Perbaikan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S-01** | **High** | `EmployeeService.php` (`update`, `delete`), `EmployeeController.php` | Admin yang sedang login dapat menghapus akun pegawainya sendiri (`DELETE /employees/{self}`), menonaktifkan dirinya (`status = inactive`), atau menurunkan perannya sendiri (`role != admin`), yang berisiko *self-lockout* admin. | Penguncian akses sistem atau hilangnya kendali administrator. | Tambahkan penjagaan di `EmployeeService` dengan menerima actor (`$request->user()`), menolak *self-delete*, *self-deactivation*, dan *self-demotion* dengan respons `409 Conflict` / `422`. (Fase 2) |
| **S-02** | **Medium** | `EmployeeService.php`, `StoreEmployeeRequest.php` | Saat membuat/memperbarui pegawai dengan `email` namun tanpa mengisi `password`, service memakai fallback hardcoded `Hash::make($data['password'] ?? 'password123')`. | Akun baru berisiko memiliki kata sandi default yang sangat mudah ditebak. | Wajibkan `password` saat `email` diisi pada pembuatan akun baru (`required_with:email`), dan hindari fallback kata sandi statis `'password123'`. (Fase 3) |
| **S-03** | **Medium** | `EmployeeService.php`, `DepartmentService.php`, `PositionService.php` | Filter `search` menyisipkan input pengguna langsung ke `like "%{$search}%"` tanpa melakukan *escape* karakter wildcard SQL (`%`, `_`, `\`). | Pengguna dapat memicu *wildcard flooding* (`%` mengembalikan seluruh tabel) dan pencarian berat. | Gunakan helper sanitasi wildcard `LIKE` terpusat (`\`, `%`, `_`) pada seluruh filter pencarian Master Data. (Fase 11) |
| **S-04** | **Medium** | `Employee.php`, `EmployeeController.php`, `DepartmentController.php`, `PositionController.php` | `Employee::$fillable` membuka kolom relasi `user_account_id`; selain itu `Controller@index` membaca `$request->only(...)` langsung tanpa `FormRequest` validasi tipe & batas panjang query. | Potensi *mass assignment* jika model dipakai di konteks lain serta parameter query tidak tervalidasi (`department_id=abc` ter-cast `0`). | Keluarkan `user_account_id` dari `$fillable` (set eksplisit via `forceFill`/relasi) dan terapkan `FormRequest` untuk query list endpoint. (Fase 2, 3, 4) |
| **S-05** | **Low** | `UserAccount.php`, `EmployeeService.php`, `MasterLookupController.php` | `UserAccount` masih memakai trait Sanctum `HasApiTokens` dan `EmployeeService::delete()` memanggil `$userAccount->tokens()->delete()` meski sistem telah bermigrasi ke `auth:jwt`; `MasterLookupController` menjadi *dead code*. | Kebingungan arsitektur auth dan *dead code* tidak terpakai. | Bersihkan referensi Sanctum yang tidak relevan pada `UserAccount` / `EmployeeService` dan hapus `MasterLookupController` setelah diverifikasi tidak dirujuk route. (Fase 2, 6) |
| **S-06** | **Low** | `bootstrap/app.php` | Belum ada renderer khusus untuk `Illuminate\Database\QueryException` pada rute `/api/*`. | Jika terjadi kegagalan constraint DB (*race condition*), Laravel saat `APP_DEBUG=true` berisiko mengekspos SQL query & skema tabel. | Tambahkan handler `QueryException` pada `/api/*` agar mengembalikan JSON standar (`409` untuk constraint violation, `500` generik tanpa detail SQL). (Fase 6) |

---

### B. Data Integrity & Input Validation

| ID | Keparahan | Lokasi | Temuan | Rencana Perbaikan |
| :--- | :--- | :--- | :--- | :--- |
| **V-01** | **Medium** | `StoreEmployeeRequest.php`, `UpdateEmployeeRequest.php` | `employee_code` dan `email` tidak dinormalisasi (`trim` & `strtolower` email) di `prepareForValidation()` sebelum validasi `unique`; `join_date` hanya memakai rule `date` tanpa `date_format:Y-m-d`; mengirim `role` pada pegawai tanpa `email`/akun tidak ditolak oleh validasi. | Tambahkan `prepareForValidation()`, validasi `date_format:Y-m-d`, validasi konsistensi `password`/`role` terhadap `email`/akun. (Fase 3) |
| **V-02** | **Medium** | `StoreEmploymentTypeRequest.php`, `UpdateEmploymentTypeRequest.php`, `EmploymentTypeService.php` | `name` tidak di-trim sebelum validasi `unique`; `EmploymentTypeService::create()` dan `update()` belum membungkus operasi dalam `DB::transaction(...)` dan tidak menormalisasi spasi nama. | Tambahkan `prepareForValidation()` pada Request dan `DB::transaction(...)` + normalisasi `trim` pada `EmploymentTypeService`. (Fase 3, 5) |
| **V-03** | **Medium** | `StoreDepartmentRequest.php`, `UpdateDepartmentRequest.php`, `StorePositionRequest.php`, `UpdatePositionRequest.php` | `code`, `name`, `title`, dan `level` belum di-trim via `prepareForValidation()` sebelum pengecekan `Rule::unique(...)`; `manager_id` di departemen tidak membatasi bahwa pegawai manajer harus berstatus `'active'`. | Tambahkan `prepareForValidation()` untuk trim input dan gunakan `Rule::exists('employees', 'id')->where('status', 'active')` untuk `manager_id`. (Fase 4) |
| **D-01** | **Medium** | `EmployeeService.php`, `EmployeeController.php` | `EmployeeService::delete()` hanya mengecek `managedDepartments`, `Task`, `TaskAssignment(assigned_by)`, `ImprovementAction`, dan `ActionUpdate`, belum mengecek riwayat operasional pegawai sebagai pelaku (`taskAssignments`, `workLogs`, `overtimes`, `leaveRequests`, `surveyResponses`, `workplaceIssues`, `safetyIncidents`, `trainingParticipations`, `employeeCompetencies`) yang bisa terhapus diam-diam via `cascadeOnDelete`; `EmployeeController@show` melakukan eager load langsung di controller. | Pindahkan logika detail `show` ke `EmployeeService::find()`, perketat guard hapus pegawai yang masih memiliki riwayat operasional penting (`409 Conflict`), dan pertahankan penghapusan bersih untuk pegawai tanpa riwayat. (Fase 5) |

---

### C. Code Quality & Maintainability

| ID | Keparahan | Lokasi | Temuan | Rencana Perbaikan |
| :--- | :--- | :--- | :--- | :--- |
| **Q-01** | **Low** | `routes/api.php`, `Pbi01EmployeeManagementTest.php`, dll. | `php vendor/bin/pint --test` gagal pada 6 file akibat urutan `use` import dan unused import (`Hash` di `Pbi01EmployeeManagementTest`). | Perbaiki seluruh pelanggaran Pint sehingga `php vendor/bin/pint --test` lulus dengan exit code `0`. (Fase 6) |
| **Q-02** | **Medium** | `EmployeeService.php`, `DepartmentService.php`, `PositionService.php` | Logika sanitasi string dan filtering `like` berulang di tiga service Master Data tanpa helper bersama. | Ekstrak helper query/sanitasi yang bersih agar memenuhi prinsip DRY pada `AGENTS.md`. (Fase 6, 11) |

---

### D. UI/UX, Frontend Security, State Handling & Accessibility

| ID | Keparahan | Lokasi | Temuan | Rencana Perbaikan |
| :--- | :--- | :--- | :--- | :--- |
| **F-01** | **Medium** | `api.js`, `employeeService.js`, `RoleRouteGuard.jsx` | `employeeService.js` menduplikasi `getDepartments()` dan `getPositions()` yang sudah ada di `departmentService.js` dan `positionService.js`; `extractApiError` belum menandai status HTTP (`403`/`409`/`422`) untuk penanganan UX yang spesifik. | Hilangkan duplikasi service atau delegasikan secara terstruktur, dan perkaya `extractApiError` dengan status HTTP serta penanganan 403 yang informatif. (Fase 7) |
| **F-02** | **Medium** | `EmployeesPage.jsx` | Setiap ketikan di kolom search memanggil 4 endpoint sekaligus (termasuk master lookup yang tidak berubah) tanpa *debounce*; modal Tambah Pegawai menampilkan placeholder default `password123` dan mengizinkan email tanpa password; error validasi `422` hanya tampil sebagai banner tunggal tanpa highlight field (`aria-invalid`). | Pisahkan load lookup master dari query filter pegawai, tambahkan debounce pencarian, wajibkan password minimal 8 karakter saat email diisi pada form create, dan tampilkan *field-level error* dengan atribut ARIA. (Fase 8) |
| **F-03** | **Medium** | `DepartmentsPage.jsx`, `PositionsPage.jsx` | `DepartmentsPage.jsx` belum memuat detail daftar anggota departemen (`getDepartment(id)`) saat Detail `FormSheet` dibuka; `PositionsPage.jsx` menelan error `getPosition(id)` secara diam-diam tanpa notifikasi; kedua halaman belum memiliki debounce pencarian, field-level error feedback, dan indikator visual status referensi aktif yang seragam di tabel. | Tambahkan debounce pencarian, fetch detail pegawai di `DepartmentsPage` beserta penanganan error eksplisit di kedua halaman, tampilkan *field-level error* dengan ARIA, dan seragamkan indikator keterikatan data master di tabel. (Fase 9) |
| **F-04** | **Medium** | `Pbi01*`, `Pbi02*`, `Pbi12*` | Cakupan automated test belum menguji skenario *self-lockout* admin, *mass-assignment* `user_account_id`, penolakan `manager_id` berstatus `inactive`, batas panjang query & escaping wildcard `LIKE`, serta guard relasi operasional pegawai. | Lengkapi feature & security tests di Fase 10 dan Fase 11 untuk menutup seluruh matriks keamanan dan edge-case. (Fase 10, 11) |

---

## 4. Roadmap Pelaksanaan (11 Fase)

1. **Fase 1 (`b705a54`):** Audit Baseline & Dokumentasi Temuan (`docs/AUDIT_MASTER_DATA.md`) - *Selesai*
2. **Fase 2 (`bc70d75`):** Hardening RBAC, Self-Lockout Guard, & Mass-Assignment Protection - *Selesai*
3. **Fase 3 (`c788363`):** Hardening Validasi Input PBI-01 (`Employees` & `EmploymentTypes`) - *Selesai*
4. **Fase 4 (`1b20388`):** Hardening Validasi Input PBI-02 & PBI-12 (`Departments` & `Positions`) - *Selesai*
5. **Fase 5 (`45a4809`):** Audit Integritas Data, `restrictOnDelete`, & Transaksi DB - *Selesai*
6. **Fase 6 (`b505737`):** Refactoring Kualitas Kode, Exception Handling, Dead Code, & Pint Compliance - *Selesai*
7. **Fase 7 (`378b87e`):** Audit Keamanan Layanan API Frontend & `RoleRouteGuard` - *Selesai*
8. **Fase 8 (`231afc8`):** Audit Kualitas UI, State Handling, & Aksesibilitas PBI-01 Frontend (`EmployeesPage`) - *Selesai*
9. **Fase 9 (`65ce53a`):** Audit Kualitas UI, State Handling, & Aksesibilitas PBI-02 & PBI-12 Frontend (`DepartmentsPage` & `PositionsPage`) - *Selesai*
10. **Fase 10 (`a74e84d`):** Penguatan Automated Security & Regression Tests (`Pbi01`, `Pbi02`, `Pbi12`) - *Selesai*
11. **Fase 11:** Sanitasi Wildcard Pencarian `LIKE` & Finalisasi Checklist Audit Berkala - *Selesai*

---

## 5. Status Akhir Perbaikan (16 Temuan)

| ID | Keparahan | Status | Ringkasan Perbaikan & Bukti Implementasi |
| :--- | :--- | :--- | :--- |
| **S-01** | **High** | **Resolved** | Penjagaan self-delete, self-deactivation, dan self-role-demotion (`409 Conflict`) di `EmployeeService` & `EmployeeController` (`bc70d75`). |
| **S-02** | **Medium** | **Resolved** | `password` wajib (`required_with:email` dan `after()` hook saat provisioning akun baru); fallback statis diganti `Str::password(16)` di `EmployeeService` (`c788363`). |
| **S-03** | **Medium** | **Resolved** | Sanitasi wildcard SQL `LIKE` (`!`, `%`, `_` dengan `ESCAPE '!'`) terpusat pada `FiltersSearchableColumns::applySearchFilter` + uji regresi di `Pbi01`, `Pbi02`, `Pbi12` (Fase 11). |
| **S-04** | **Medium** | **Resolved** | `user_account_id` dihapus dari `Employee::$fillable` (`bc70d75`); `ListEmployeesRequest`, `ListDepartmentsRequest`, dan `ListPositionsRequest` memvalidasi seluruh query param (`c788363`, `1b20388`). |
| **S-05** | **Low** | **Resolved** | Trait Sanctum `HasApiTokens` dihapus dari `UserAccount`, pembersihan `$userAccount->tokens()->delete()` (`bc70d75`), dan penghapusan dead code `MasterLookupController` (`b505737`). |
| **S-06** | **Low** | **Resolved** | Renderer `QueryException` ditambahkan di `bootstrap/app.php` (`409` untuk constraint violation, `500` generik tanpa kebocoran SQL/stack trace) (`b505737`). |
| **V-01** | **Medium** | **Resolved** | `prepareForValidation()` normalisasi trim + lowercase email dan aturan `date_format:Y-m-d` diterapkan pada `StoreEmployeeRequest` & `UpdateEmployeeRequest` (`c788363`). |
| **V-02** | **Medium** | **Resolved** | Normalisasi whitespace `name` pada `StoreEmploymentTypeRequest`/`UpdateEmploymentTypeRequest` (`c788363`) serta transaksi `DB::transaction(...)` & `find()` pada `EmploymentTypeService` (`45a4809`). |
| **V-03** | **Medium** | **Resolved** | `prepareForValidation()` trim/normalize pada `Store/UpdateDepartmentRequest` dan `Store/UpdatePositionRequest` serta `Rule::exists('employees', 'id')->where('status', 'active')` untuk `manager_id` (`1b20388`). |
| **D-01** | **Medium** | **Resolved** | `EmployeeService::find()`, guard `hasOperationalHistory()` (15 relasi operasional/wellbeing/audit) saat hapus pegawai (`409`), dan cek `decentWorkScores()` + `DB::transaction` pada `DepartmentService::delete()` (`45a4809`). |
| **Q-01** | **Low** | **Resolved** | Seluruh pelanggaran style Laravel Pint diperbaiki; `php vendor/bin/pint --test` lulus bersih (`b505737`). |
| **Q-02** | **Medium** | **Resolved** | Trait bersama `FiltersSearchableColumns` digunakan oleh `EmployeeService`, `DepartmentService`, dan `PositionService` (`b505737`), ditambah escaping wildcard aman di Fase 11. |
| **F-01** | **Medium** | **Resolved** | `api.js` dilengkapi `timeout: 15000`, `buildQueryParams`, `normalizeResourceId`, `extractApiError` status-aware; delegasi service dirapikan; `RoleRouteGuard` memeriksa `KNOWN_ROLES` & `is_active === false` (`378b87e`). |
| **F-02** | **Medium** | **Resolved** | `useDebouncedValue` (300ms), lookup service terpisah, penghapusan placeholder `password123`, validasi klien & error `422` per-field dengan atribut ARIA di `EmployeesPage.jsx` (`231afc8`). |
| **F-03** | **Medium** | **Resolved** | Ekstraksi komponen `AssignedEmployeesList`, debounce pencarian, fetch detail departemen + error handling eksplisit, validasi klien & ARIA di `DepartmentsPage.jsx` & `PositionsPage.jsx`, selaras dengan ADS Visual Refresh `DESIGN.md` v4.0 (`65ce53a`). |
| **F-04** | **Medium** | **Resolved** | Penambahan automated security, RBAC, integritas relasi, validasi query/payload, dan wildcard search regression tests pada `Pbi01EmployeeManagementTest`, `Pbi02DepartmentManagementTest`, dan `Pbi12PositionManagementTest` (`a74e84d`, Fase 11). |

---

## 6. Hasil Verifikasi Akhir & Checklist Audit Berkala

### Verifikasi Akhir (13 Desember 2026)
- **Laravel Pint (`php vendor/bin/pint --test`):** **Lulus** (`{"tool":"pint","result":"passed"}`).
- **Master Data Feature & Security Suite (`php artisan test --filter="Pbi01|Pbi02|Pbi12"`):** **Lulus** (`34 passed`, `358 assertions`).
- **Full Backend Test Suite (`php artisan test`):** `161 passed, 2 failed` dari `163` test (`1739` assertions). Dua kegagalan hanya berasal dari baseline pra-ada di luar cakupan Master Data pada `Tests\Feature\Pbi10ManagerDashboardTest`.
- **Frontend Production Build (`npm run build`):** **Lulus** (`3576 modules transformed`, selesai dalam `20.82s`).

### Checklist Audit Berkala Modul Master Data
Jalankan checklist berikut setiap kali ada perubahan skema, API, atau UI pada modul Master Data (`PBI-01`, `PBI-02`, `PBI-12`):
- [ ] **RBAC & Auth:** Verifikasi rute `GET` (`role:admin,manager`), rute tulis/hapus (`role:admin`), blokir `employee` (`403`), blokir `guest` (`401`), dan guard *self-lockout* admin (`409`).
- [ ] **Mass-Assignment & FK:** Pastikan kolom sensitif (`user_account_id`, `role`, status internal) tidak terbuka di `$fillable`, dan FK `manager_id` memvalidasi pegawai berstatus `active`.
- [ ] **Normalisasi & Sanitasi:** Pastikan semua `FormRequest` (create, update, dan list query) memakai `prepareForValidation()` untuk trim/normalize serta pencarian memakai `FiltersSearchableColumns` (wildcard `LIKE` ter-escape).
- [ ] **Transaksi & Integritas Hapus:** Pastikan operasi multi-tabel memakai `DB::transaction(...)` dan penghapusan master yang masih direferensikan pegawai, tugas, atau catatan audit mengembalikan `409 Conflict` tanpa error SQL `500`.
- [ ] **Frontend State, Tokens & Aksesibilitas:** Pastikan 4 state UI (`Loading`, `Empty`, `Error`, `Success`) tertangani, error `422` dipetakan ke field dengan `aria-invalid`/`aria-describedby`/`role="alert"`, tanpa warna hex mentah maupun em-dash (`DESIGN.md` v4.0).
- [ ] **Automated Gates:** Jalankan `php vendor/bin/pint --test`, `php artisan test --filter="Pbi01|Pbi02|Pbi12"`, dan `npm run build` hingga seluruhnya lulus bersih.
