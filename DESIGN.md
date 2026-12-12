# UI/UX & Brand Identity Design System (DESIGN.md): WorkBalance

**Versi Dokumen:** 4.0 (Atlassian Design System Visual Refresh - Jira 2025/2026)  
**Tanggal:** 11 Desember 2026  
**Mode Permukaan:** `Operate` (Enterprise Workforce & SDG 8 Decision Support System)  
**Referensi Produk & Teknis:** `PRD.md` & `ARCHITECTURE.md`  
**Tagline Merek:** "Decent Work, Better Life"

---

## 1. Filosofi Visual & Batasan Mutlak (Guardrails)

Dokumen ini menjadi satu-satunya sumber kebenaran (*single source of truth*) untuk seluruh implementasi frontend **WorkBalance** dengan **React 19**, **Tailwind CSS v4**, **`shadcn/ui` (Radix Primitives)**, **Recharts**, **TanStack Table v9**, dan **`motion/react`**.

### 1.1 Prinsip Estetika ("Atlassian Design System Visual Refresh - Jira")
WorkBalance mengadopsi sistem visual **Atlassian Design System (ADS) Visual Refresh (Jira 2025/2026)** dengan kepadatan informasi presisi, tata letak kerja penuh, identitas kunci isu (*issue key*), Status Lozenge, papan Kanban, dan panel metadata terstruktur yang dipadukan dengan disiplin domain SDG 8:

- **Aturan Distribusi Warna 90 / 10 (Neutral-First ADS Hierarchy):**
  - **90% permukaan adalah lapisan netral terkalibrasi** berbasis tangga elevasi **Light Mode** (`--ds-surface-sunken` `#F8F8F8` sebagai kanvas dasar < `--ds-surface` / `--ds-surface-raised` / `--ds-surface-overlay` `#FFFFFF`) dan **Dark Mode** (`--ds-surface-sunken` `#18191A` < `--ds-surface` `#1F1F21` < `--ds-surface-raised` `#242528` < `--ds-surface-overlay` `#2B2C2F`).
  - **10% warna merek & semantik** digunakan secara terukur untuk tombol aksi primer (`#1868DB` Light / `#669DF1` Dark), item navigasi aktif (`--ds-background-selected` / `--ds-text-selected`), Status Lozenge (`subtle` dan `bold`), indikator regulasi PP No. 35/2021, serta seri grafik.
  - **Tombol Aksi Primer (`Button variant="default"`):** Menggunakan token `--primary` (`--ds-background-brand-bold`: `#1868DB` Light, `#669DF1` Dark) dengan teks kontras tinggi `--primary-foreground` (`#FFFFFF` Light, `#1F1F21` Dark), tinggi standar `h-8` (`32px`), dan radius `6px` (`rounded-md` / `rounded-[6px]`).
- **Light & Dark Themes Tanpa FOUC dengan Transisi ADS (`150ms cubic-bezier(0.4, 1, 0.6, 1)`):**
  - Kunjungan pertama mengikuti preferensi OS (`prefers-color-scheme`) melalui script inline blocking di [index.html](file:///c:/Kuliah/PPL/WorkBalance/frontend/index.html) (`theme-color` `#f8f8f8` Light / `#18191a` Dark), lalu persisten pada `localStorage` key `wb_theme` melalui [ThemeContext.jsx](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/context/ThemeContext.jsx) dan `ThemeSwitch` di Global Top Bar (`AppShell`) maupun pojok kanan atas `LoginPage`.
  - Saat pergantian tema, atribut `data-theme-switching="true"` menonaktifkan sementara transisi CSS agar peralihan Light/Dark bebas kedipan (*flash-free*), dan seluruh mikro-animasi mematuhi `@media (prefers-reduced-motion: reduce)`.
- **Geometri Sudut Tegas & Elevasi ADS Terstruktur:**
  - **Radius Jira:** `2px` (`--radius-xs`), `3px` (`StatusBadge` Lozenge), `4px` (`IssueKeyChip` / `--radius-sm`), `6px` (`Button`, `Input`, `Select`, `Textarea`, sidebar nav items, Kanban issue cards, filter toolbars, sub-panel sunken / `--radius-md`), `8px` (`KpiStatCard`, `HeroBentoCard`, `DataTable`, kolom `KanbanBoard`, panel konten / `--radius-lg`), dan `12px` (`Dialog`).
  - **Shadow Elevasi Resmi:** Kartu terangkat menggunakan `shadow-[var(--ds-shadow-raised)]` (`border border-border`), sedangkan overlay (`DropdownMenu`, `Popover`, `Dialog`, `FormSheet`, `CommandMenu`) menggunakan `shadow-[var(--ds-shadow-overlay)]`.
- **Privasi Visual Survei (Mutlak NFR-02):**
  - Antarmuka `manager` dan `admin` **dilarang keras** merender tabel atau daftar `employee_id`, `full_name`, atau `comments` survei per individu. Seluruh visualisasi survei manajer/admin wajib berupa agregat departemen (`AVG` & `COUNT`) dan metadata periode survei.
- **Terminologi Non-Punitive & Zero Em Dash Copy:**
  - Hindari terminologi penghakiman individu (*"Kinerja Buruk"*, *"Pegawai Bermasalah"*). Gunakan bahasa pendukung keputusan sesuai PRD: *"Risiko Beban Tinggi"*, *"Perlu Redistribusi Tugas"*, *"Perlu Perhatian"*, *"Prioritas Tindakan"*.
  - **Zero Em Dash (`U+2014`):** Dilarang menggunakan em dash pada judul tab, label UI, opsi dropdown, komentar kode, dokumen, maupun respons pesan. Gunakan tanda hubung `-` atau pemisah tengah `·` (`&middot;`), serta en dash (`–`, `U+2013`) hanya untuk rentang angka/tanggal jika diperlukan.
- **Strict Scope Boundary:** Tidak ada integrasi Payroll, absensi biometrik, BPJS, payment gateway, maupun OAuth pihak ketiga (`AGENTS.md`).

---

## 2. Brand Identity, `BrandLogo`, & Aset Offline

### 2.1 Anatomi Logo
Logo **WorkBalance** (`src/components/workbalance/BrandLogo.jsx`) terdiri atas tiga pilar vertikal berujung membulat (*capsule bars*) yang disatukan satu garis lengkung (*arc*):
- **Pilar Kiri (`var(--brand-blue)` atau `var(--ds-border-focused)` saat `inverted`):** Struktur tugas dan profesionalisme kerja.
- **Pilar Tengah (`var(--chart-2)`, tertinggi):** Kesejahteraan, kesehatan, dan pertumbuhan berkelanjutan (SDG 8).
- **Pilar Kanan (`var(--chart-3)`):** Kewaspadaan dini dan dinamika beban kerja.
- **Lengkungan Penyeimbang (`currentColor` / `text-foreground`, atau `text-white` saat `inverted`):** Titik tumpu keseimbangan yang beradaptasi otomatis pada Light Mode, Dark Mode, maupun di atas foto gelap Login.

### 2.2 Varian `BrandLogo` (`src/components/workbalance/BrandLogo.jsx`)

| Varian | Ukuran Simbol & Wordmark | Tagline / Prop | Lokasi Penggunaan |
| :--- | :--- | :--- | :--- |
| `mark` | Simbol `size-7` (`28px`) | Tidak ada (`inverted`) | Rail ikon sidebar ciut, layar loading verifikasi sesi. |
| `compact` | Simbol `size-6` (`24px`) + wordmark `15px` bold | Tidak ada (`inverted`) | **Global Top Bar (`56px`)** `AppShell.jsx`. |
| `horizontal` | Simbol `size-8` (`32px`) + wordmark `19px` bold | Tidak ada (`inverted`) | Sheet navigasi mobile, header Login mobile. |
| `lockup` | Simbol `size-10` (`40px`) + wordmark `26px` bold | `Decent Work, Better Life` + `inverted` | Panel foto editorial kiri Login desktop (`inverted={true}`). |

### 2.3 Aset Lokal (100% Offline-Safe)
- Ikon & logo vektor: [favicon.svg](file:///c:/Kuliah/PPL/WorkBalance/frontend/public/favicon.svg) dan [workbalance_horizontal_logo.svg](file:///c:/Kuliah/PPL/WorkBalance/frontend/public/assets/workbalance_horizontal_logo.svg).
- Carousel 3 foto editorial halaman Login (`SLIDE_DURATION_MS = 3000`, klik indikator manual, jeda otomatis saat hover):
  1. [login-hero.jpg](file:///c:/Kuliah/PPL/WorkBalance/frontend/public/assets/login-hero.jpg) (Keseimbangan beban kerja mingguan & PP No. 35/2021)
  2. [login-hero-2.jpg](file:///c:/Kuliah/PPL/WorkBalance/frontend/public/assets/login-hero-2.jpg) (Keselamatan & kesehatan kerja K3 SDG 8.8)
  3. [login-hero-3.jpg](file:///c:/Kuliah/PPL/WorkBalance/frontend/public/assets/login-hero-3.jpg) (Keputusan tim objektif, non-punitif, & privasi survei NFR-02)

---

## 3. Arsitektur Token 3-Lapisan & Referensi Verbatim `--ds-*` (`src/index.css`)

Seluruh komponen dan halaman **WAJIB** menggunakan token semantik CSS atau token `--ds-*` (`bg-[var(--ds-surface-raised)]`, `bg-[var(--ds-surface-sunken)]`, `text-[var(--ds-text-subtle)]`, `text-foreground`, `text-success`, `bg-warning-subtle`, `border-danger-border`, `bg-primary`, dst.). **DILARANG** menulis warna hex hardcoded, literal `oklch(...)`, maupun kelas palet Tailwind mentah (`slate-*`, `emerald-*`, `amber-*`, `rose-*`, `sky-*`, `gray-*`) di luar [frontend/src/index.css](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/index.css).

Nilai token berikut diekstrak langsung via Chrome DevTools dari live CSS cascade **Atlassian Design System (`atlassian.design`)** pada mode Light dan Dark.

### 3.1 Layer 1: Surfaces (`--ds-surface*`)

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Peran pada WorkBalance |
| :--- | :--- | :--- | :--- |
| `--ds-surface` | `#FFFFFF` | `#1F1F21` | Topbar `56px`, Left Sidebar `240px`/`56px`, kartu dasar |
| `--ds-surface-sunken` | `#F8F8F8` | `#18191A` | Kanvas latar halaman (`--background`), kolom `KanbanBoard`, panel `metaPanel` & kotak catatan |
| `--ds-surface-raised` | `#FFFFFF` | `#242528` | `HeroBentoCard`, `KpiStatCard`, `DataTable`, kartu `KanbanIssueCard`, kartu form Login |
| `--ds-surface-overlay` | `#FFFFFF` | `#2B2C2F` | `FormSheet`, `Dialog`, `Popover`, `DropdownMenu`, `CommandMenu` |
| `--ds-surface-hovered` | `#F0F1F2` | `#242528` | Permukaan hover sekunder (`--muted`) |
| `--ds-surface-pressed` | `#DDDEE1` | `#2B2C2F` | Permukaan saat ditekan |
| `--ds-surface-raised-hovered` | `#F0F1F2` | `#2B2C2F` | Kartu `KanbanIssueCard` & kartu terangkat saat hover |
| `--ds-surface-overlay-hovered` | `#F0F1F2` | `#303134` | Item menu/overlay saat hover |
| `--ds-surface-container` | `#17171708` | `#BDBDBD0A` | Wadah aksen sekunder halus |
| `--ds-surface-container-hovered` | `#0515240F` | `#CECED912` | Wadah aksen sekunder saat hover |

### 3.2 Layer 1: Text & Links (`--ds-text*`, `--ds-link*`)

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Peran |
| :--- | :--- | :--- | :--- |
| `--ds-text` | `#292A2E` | `#CECFD2` | Tipografi utama (`--foreground`) & heading |
| `--ds-text-subtle` | `#505258` | `#A9ABAF` | Label sekunder (`--muted-foreground`), sidebar nav, header kolom tabel |
| `--ds-text-subtlest` | `#6B6E76` | `#96999E` | Breadcrumb, placeholder, caption, timestamp, judul `metaTitle` |
| `--ds-text-inverse` | `#FFFFFF` | `#1F1F21` | Teks di atas latar bold (`--primary-foreground`, Lozenge `appearance="bold"`) |
| `--ds-text-brand` | `#1868DB` | `#669DF1` | Kata `Balance` pada `BrandLogo`, aksen brand |
| `--ds-text-selected` | `#1868DB` | `#669DF1` | Item sidebar aktif, tab underline aktif, teks chip terpilih |
| `--ds-text-disabled` | `#080F214A` | `#E5E9F640` | Elemen nonaktif |
| `--ds-text-danger` / `-bolder` | `#AE2E24` / `#5D1F1A` | `#FD9891` / `#FFD5D2` | Teks error & status danger / Override PP 35/2021 |
| `--ds-text-warning` / `-bolder` | `#9E4C00` / `#693200` | `#FBC828` / `#FCE4A6` | Teks peringatan & status warning |
| `--ds-text-warning-inverse` | `#292A2E` | `#1F1F21` | Teks di atas `--ds-background-warning-bold` (`#FBC828`) |
| `--ds-text-success` / `-bolder` | `#4C6B1F` / `#37471F` | `#B3DF72` / `#D3F1A7` | Teks sukses & status baik/selesai |
| `--ds-text-information` / `-bolder` | `#1558BC` / `#123263` | `#8FB8F6` / `#CFE1FD` | Teks info, terencana, & banner NFR-02 |
| `--ds-text-discovery` / `-bolder` | `#803FA5` / `#48245D` | `#D8A0F7` / `#EED7FC` | Teks rekomendasi deterministik & survei (`tone="discovery"`) |
| `--ds-link` / `-pressed` | `#1868DB` / `#1558BC` | `#669DF1` / `#8FB8F6` | Tautan interaktif & judul item dapat diklik |

### 3.3 Layer 1: Icons & Borders (`--ds-icon*`, `--ds-border*`)

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) |
| :--- | :--- | :--- |
| `--ds-icon` / `-subtle` / `-subtlest` | `#292A2E` / `#505258` / `#6B6E76` | `#CECFD2` / `#A9ABAF` / `#96999E` |
| `--ds-icon-inverse` | `#FFFFFF` | `#1F1F21` |
| `--ds-icon-brand` / `-selected` | `#1868DB` / `#1868DB` | `#669DF1` / `#669DF1` |
| `--ds-icon-danger` / `-warning` / `-success` | `#C9372C` / `#E06C00` / `#6A9A23` | `#F15B50` / `#FBC828` / `#82B536` |
| `--ds-icon-information` / `-discovery` | `#357DE8` / `#AF59E1` | `#4688EC` / `#BF63F3` |
| `--ds-border` | `#0B120E24` | `#E3E4F21F` |
| `--ds-border-bold` | `#7D818A` | `#7E8188` |
| `--ds-border-input` / `-input-search` | `#8C8F97` / `#0B120E24` | `#7E8188` / `#E3E4F21F` |
| `--ds-border-focused` | `#4688EC` | `#8FB8F6` |
| `--ds-border-selected` / `-brand` | `#1868DB` / `#1868DB` | `#669DF1` / `#669DF1` |
| `--ds-border-danger` / `-subtle` | `#E2483D` / `#FD9891` | `#F15B50` / `#AE2E24` |
| `--ds-border-warning` / `-subtle` | `#E06C00` / `#FBC828` | `#F68909` / `#9E4C00` |
| `--ds-border-success` / `-subtle` | `#6A9A23` / `#B3DF72` | `#82B536` / `#4C6B1F` |
| `--ds-border-information` / `-subtle` | `#357DE8` / `#8FB8F6` | `#4688EC` / `#1558BC` |
| `--ds-border-discovery` / `-subtle` | `#AF59E1` / `#D8A0F7` | `#BF63F3` / `#803FA5` |

### 3.4 Layer 1: Brand, Interactive, & Semantic Backgrounds (`--ds-background-*`)

| Token | Light Mode (`:root`) | Dark Mode (`.dark`) |
| :--- | :--- | :--- |
| `--ds-background-brand-bold` / `-hovered` / `-pressed` | `#1868DB` / `#1558BC` / `#144794` | `#669DF1` / `#8FB8F6` / `#ADCBFB` |
| `--ds-background-brand-subtlest` | `#E9F2FE` | `#1C2B42` |
| `--ds-background-neutral` / `-hovered` / `-pressed` | `#0515240F` / `#0B120E24` / `#080F214A` | `#CECED912` / `#E3E4F21F` / `#E5E9F640` |
| `--ds-background-neutral-subtle` / `-hovered` | `#00000000` / `#0515240F` | `#00000000` / `#CECED912` |
| `--ds-background-neutral-bold` | `#292A2E` | `#CECFD2` |
| `--ds-background-selected` / `-hovered` | `#E9F2FE` / `#CFE1FD` | `#1C2B42` / `#123263` |
| `--ds-background-input` / `-hovered` | `#FFFFFF` / `#F8F8F8` | `#242528` / `#2B2C2F` |
| `--ds-background-danger` / `-subtler` / `-bold` / `-bold-hovered` | `#FFECEB` / `#FFD5D2` / `#C9372C` / `#AE2E24` | `#42221F` / `#5D1F1A` / `#F87168` / `#FD9891` |
| `--ds-background-warning` / `-subtler` / `-bold` | `#FFF5DB` / `#FCE4A6` / `#FBC828` | `#3A2C1F` / `#693200` / `#FBC828` |
| `--ds-background-success` / `-subtler` / `-bold` | `#EFFFD6` / `#D3F1A7` / `#5B7F24` | `#28311B` / `#37471F` / `#94C748` |
| `--ds-background-information` / `-subtler` / `-bold` | `#E9F2FE` / `#CFE1FD` / `#1868DB` | `#1C2B42` / `#123263` / `#669DF1` |
| `--ds-background-discovery` / `-subtler` / `-bold` | `#F8EEFE` / `#EED7FC` / `#964AC0` | `#35243F` / `#48245D` / `#C97CF4` |

### 3.5 Layer 1: Chart Tokens & Shadows

- **Chart Tokens (`--ds-chart-*`):**
  - `--ds-chart-brand` (`--chart-1`): `#357DE8` (Light) / `#4688EC` (Dark)
  - `--ds-chart-blue-bold`: `#4688EC` (Light) / `#357DE8` (Dark)
  - `--ds-chart-green-bold` (`--chart-2`): `#22A06B` (Light) / `#2ABB7F` (Dark)
  - `--ds-chart-orange-bold` (`--chart-3`): `#E06C00` (Light) / `#F68909` (Dark)
  - `--ds-chart-purple-bold` (`--chart-4`): `#BF63F3` (Light) / `#AF59E1` (Dark)
  - `--ds-chart-red-bold` (`--chart-5`): `#F15B50` (Light) / `#E2483D` (Dark)
  - `--ds-chart-teal-bold`: `#2898BD` (Light) / `#42B2D7` (Dark)
  - `--ds-chart-neutral`: `#8C8F97` (Light) / `#7E8188` (Dark)
- **Elevation Shadows (`--ds-shadow-*`):**
  - `--ds-shadow-raised`: `0px 1px 1px #1E1F2140, 0px 0px 1px #1E1F214F` (Light) | `0px 0px 0px 1px #00000000, 0px 1px 1px #01040480, 0px 0px 1px #01040480` (Dark)
  - `--ds-shadow-overlay`: `0px 8px 12px #1E1F2126, 0px 0px 1px #1E1F214F` (Light) | `0px 0px 0px 1px #BDBDBD1F, 0px 8px 12px #0104045C, 0px 0px 1px 1px #01040480` (Dark)
  - `--ds-shadow-overflow`: `0px 0px 8px #1E1F2129, 0px 0px 1px #1E1F211F` (Light) | `0px 0px 12px #0104048F, 0px 0px 1px #01040480` (Dark)

### 3.6 Layer 2 & 3: Tailwind v4 `@theme inline` Semantic Mapping

[frontend/src/index.css](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/index.css) memetakan seluruh token shadcn & WorkBalance ke `--ds-*`:
- `--background -> var(--ds-surface-sunken)` | `--foreground -> var(--ds-text)`
- `--card -> var(--ds-surface-raised)` | `--popover -> var(--ds-surface-overlay)`
- `--primary` / `--hero-primary -> var(--ds-background-brand-bold)` | `--primary-foreground -> var(--ds-text-inverse)`
- `--brand-blue -> var(--ds-text-brand)` | `--accent -> var(--ds-background-selected)` | `--accent-foreground -> var(--ds-text-selected)`
- `--secondary -> var(--ds-background-neutral)` | `--muted -> var(--ds-surface-hovered)` | `--muted-foreground -> var(--ds-text-subtle)`
- `--border -> var(--ds-border)` | `--input -> var(--ds-border-input)` | `--ring -> var(--ds-border-focused)`
- `--hover-surface -> var(--ds-background-neutral-subtle-hovered)` | `--hover-surface-strong -> var(--ds-background-neutral-hovered)` | `--hover-border -> var(--ds-border-bold)`
- `--success` / `-subtle` / `-border` / `-solid` (serta `warning`, `danger`, `info`, `discovery`) -> memetakan ke pasangan `--ds-text-*-bolder`, `--ds-background-*-subtler`, `--ds-border-*-subtle`, `--ds-background-*-bold`.
- `--sidebar -> var(--ds-surface)` | `--sidebar-foreground -> var(--ds-text-subtle)` | `--sidebar-primary -> var(--ds-text-selected)` | `--sidebar-accent -> var(--ds-background-selected)` | `--sidebar-border -> var(--ds-border)`.
- Direct utility aliases di `@theme inline`: `bg-ds-surface`, `bg-ds-surface-sunken`, `bg-ds-surface-raised`, `bg-ds-surface-overlay`, `bg-ds-selected`, `text-ds-selected`, `shadow-ds-raised`, `shadow-ds-overlay`, `shadow-ds-overflow`.

---

## 4. Tipografi Self-Hosted, Lozenge, `IssueKeyChip`, & Dynamic Table

### 4.1 Tipografi Self-Hosted (`@fontsource-variable/*`)
- **UI Sans & Heading (`@fontsource-variable/inter`):** Diikat ke `--font-sans` dan `--font-heading` (pengganti resmi *Atlassian Sans* yang 100% *offline-safe*), `text-sm leading-5` (`14px/20px`), `text-wrap: balance` pada `h1–h4`, dan `text-wrap: pretty` pada `p`.
- **Code & Identity Key Font (`@fontsource-variable/jetbrains-mono`):** Diikat ke `--font-mono` (pengganti *Atlassian Mono*) khusus untuk `<IssueKeyChip />`, shortcut keycap (`Ctrl K`, `Ctrl [`), dan nilai kode.
- **Disiplin `tabular-nums`:** Seluruh `table`, `[data-slot="kpi-stat-card"]`, `[data-slot="hero-bento-card"]`, `[data-slot="chart"]`, `.font-mono`, serta input angka/tanggal wajib menggunakan `tabular-nums`. Minimal ukuran teks `text-xs` (`12px`, kecuali label uppercase Lozenge `11px`).

### 4.2 Sistem Tanggal Teks Indonesia (`src/lib/format.js`)
- Seluruh tanggal ditampilkan dengan nama bulan Indonesia penuh: **`20 November 2026`** (`formatDate`), **`20 November 2026, 14:30`** (`formatDateTime`), **`November 2026`** (`formatMonth`), dan **`16–22 November 2026`** (`formatWeek`), dengan `toISODateLocal()` untuk mencegah pergeseran timezone WIB.
- Input menggunakan `DatePicker`, `MonthPicker`, dan `WeekPicker` (shadcn `Calendar` + `Popover`, `date-fns` locale `id`), sementara payload API tetap ISO (`YYYY-MM-DD`, `YYYY-MM`, `YYYY-Www`).

### 4.3 Jira Status Lozenge (`StatusBadge.jsx`) & `IssueKeyChip.jsx`
- **Jira Status Lozenge ([StatusBadge.jsx](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/components/workbalance/StatusBadge.jsx)):**
  - `rounded-[3px]`, `border`, `px-1.5 py-0.5 text-[11px] leading-4 font-bold uppercase tracking-[0.02em]`.
  - Mendukung `appearance="subtle"` (default) dan `appearance="bold"` (atau `isBold={true}`) untuk penekanan tinggi seperti **Override PP No. 35/2021** dan **Insiden K3 Berat (`severe`)**, dengan `showDot={false}` secara default.
  - 6 grup tone semantik:
    - `success`: `low`, `good`, `approved`, `completed`, `resolved`, `active`, `met`, `improving`, `adopted`
    - `warning`: `medium`, `needs_attention`, `pending`, `in_progress`, `gap`, `investigating`, `moderate`, `declining`, `not_adopted`
    - `danger`: `high`, `override`, `action_priority`, `rejected`, `critical_gap`, `severe`, `critical`
    - `info`: `open`, `assigned`, `enrolled`, `planned`, `todo`, `reported`, `minor`, `stable`
    - `discovery`: `recommendation`, `survey`
    - `neutral`: `cancelled`, `inactive`
- **Jira Identity Chip ([IssueKeyChip.jsx](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/components/workbalance/IssueKeyChip.jsx)):**
  - Chip `font-mono uppercase rounded-[4px] border tabular-nums` dalam ukuran `default` (`h-5`) dan `sm` (`h-[18px]`), mendukung prop `code`, `prefix` + `id` (`padLength = 3`), `icon`, `tone`, dan `interactive`.
  - Prefiks modul standar: `EMP-*` / kode pegawai, `DEPT-*` / kode departemen, `POS-*` (Jabatan), `TYP-*` (Jenis Kepegawaian), `TSK-*` (Tugas), `ASG-*` (Penugasan), `LOG-*` (Log Kerja), `WRK-*` (Risiko Beban), `REC-*` (Rekomendasi), `ACT-*` (Tindak Lanjut), `SRV-*` (Survei, `tone="discovery"`), `ISS-*` (Masalah Kerja), `INC-*` (Insiden K3), `CMP-*` (Kompetensi), `TRN-*` (Program Pelatihan), `PRT-*` (Partisipasi Pelatihan).

### 4.4 ADS Dynamic Table ([DataTable.jsx](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/components/workbalance/DataTable.jsx))
- Dikemas dalam `rounded-[8px] border border-border bg-[var(--ds-surface-raised)] shadow-[var(--ds-shadow-raised)]` dengan toolbar kompak `32px` (`h-8`), input pencarian & filter inline berjarak `8px`, tombol utama `variant="default"`, dan paginasi bernomor `< 1 2 ... N >`.
- Header kolom memiliki `border-b-2`, teks `12px font-semibold text-muted-foreground`, serta **Hold-and-Drag Column Resizing** (TanStack Table v9 `columnSizingFeature` + `columnResizingFeature`), klik 2x untuk reset kolom tunggal, dan tombol `Reset Lebar` otomatis.
- Baris tabel memakai hover `--ds-background-neutral-subtle-hovered`, indikator baris terseleksi/klik, dan **Smart Truncated Tooltip (`TruncatedText.jsx` / `OverflowTooltipCell`)** yang memeriksa `scrollWidth > clientWidth` saat hover (~150ms) sebelum menampilkan Radix Tooltip teks lengkap tanpa duplikasi tooltip browser.
- Pembaruan otomatis terjadi pascamutasi dan saat fokus tab kembali aktif (`useRefetchOnFocus`) tanpa tombol refresh manual.

---

## 5. Arsitektur Jira Cloud App Shell, Pola Halaman, & Katalog Komponen

### 5.1 Global Top Bar `56px` & Collapsible Left Sidebar ([AppShell.jsx](file:///c:/Kuliah/PPL/WorkBalance/frontend/src/components/AppShell.jsx))
- **Full-Width Sticky Global Top Bar (`h-14` / `56px`):**
  - **Kiri:** Pemicu navigasi mobile + tombol collapse sidebar (`Ctrl [`) + `<BrandLogo variant="compact" />`.
  - **Tengah:** Search bar trigger kompak `h-8` (`Ctrl K` membuka `CommandMenu`) + tombol primer biru **`+ Buat`** (`Button variant="default" size="sm"`) dengan dropdown kontekstual per peran (`admin`, `manager`, `employee`).
  - **Kanan:** Slot aksi halaman (`actions`), **`ThemeSwitch`**, ikon tooltip regulasi **`PP No. 35/2021`**, dan menu profil pengguna (nama, peran, tautan cepat, keluar).
- **Collapsible Left Sidebar (`w-60` `240px` expanded / `w-14` `56px` icon rail collapsed):**
  - Persisten di `localStorage` key `wb_sidebar_collapsed` dengan shortcut `Ctrl + [`.
  - Header konteks workspace (`Administrasi Sistem` / `Ruang Kerja Manajer` / `Ruang Kerja Pegawai`), grup navigasi `h-8 rounded-[6px]`, item aktif memakai latar `--ds-background-selected`, teks `--ds-text-selected`, serta garis indikator vertikal `--ds-border-selected` di tepi kiri.
- **Konten Utama `<main>`:** Default merender `<PageHeader />` (dapat di-opt-out lewat prop `hidePageHeader` untuk halaman yang merender `<PageHeader />` kustom di dalam body seperti `EmployeeDashboardPage`).

### 5.2 Pola Halaman & Komponen Jira WorkBalance
- **`PageHeader` (`PageHeader.jsx`):** Breadcrumb `12px`, judul `H1` `24px/28px font-semibold tracking-[-0.02em]`, slot `badge` Lozenge, `description`, slot `actions` kanan, dan slot `filters` bawah.
- **`KanbanBoard` & `KanbanIssueCard` (`KanbanBoard.jsx`):**
  - Kolom board memakai latar `--ds-surface-sunken` (`rounded-[8px]`), header kolom status uppercase + hitungan item + titik indikator warna ADS.
  - Kartu isu (`KanbanIssueCard`) memakai latar `--ds-surface-raised`, `shadow-[var(--ds-shadow-raised)]`, `rounded-[6px]`, `IssueKeyChip`, Lozenge status/prioritas, avatar assignee (`--ds-background-selected`), tenggat waktu, tombol aksi cepat pindah status (inklusif keyboard & tanpa drag-and-drop yang rapuh), serta klik kartu untuk membuka `FormSheet`.
  - Diterapkan dengan switcher **`Daftar | Papan`** (`ToggleGroup`) pada `TasksPage` (4 kolom: `open`, `in_progress`, `completed`, `cancelled`), `TaskAssignmentsPage` (3 kolom: `assigned`, `in_progress`, `completed`), dan tab Monitoring Tindak Lanjut pada `RecommendationsAndActionsPage` (4 kolom: `planned`, `in_progress`, `completed`, `cancelled`).
- **2-Column Jira Issue Detail Drawer (`FormSheet.jsx`):**
  - Mendukung prop `headerBadge`, `metaTitle`, dan `metaPanel`. Ketika `metaPanel` diberikan, drawer otomatis melebar (`xl`) dalam grid `lg:grid-cols-12`: `col-span-7` berisi deskripsi/rencana/timeline audit NFR-08 dalam panel sunken, sedangkan `col-span-5` berisi panel metadata sticky kanan (`rounded-[8px] border border-border bg-[var(--ds-surface-sunken)] p-4`).
  - Form tambah/ubah tetap 1-kolom rapi (`input`/`select` `h-9 rounded-[6px]`); drawer `Agregat Departemen` pada `SurveysPage` dipertahankan `size="xl"` 1-kolom penuh agar `<DataTable>` agregat departemen tetap lapang.
- **Dasbor & Grafik (`HeroBentoCard`, `KpiStatCard`, `Charts.jsx`):**
  - `ManagerDashboardPage`: `<HeroBentoCard>` (KPI 2x2 kiri + `WorkHoursBarChart` kanan), tabel 8 baris **`Prioritas Redistribusi`** dengan `IssueKeyChip` + `StatusBadge` Lozenge + klik baris buka drawer 2-kolom, dan `DecentWorkDonutChart` 6 dimensi.
  - `EmployeeDashboardPage`: `<PageHeader>` sapaan + `<IssueKeyChip>`, `<HeroBentoCard>` profil beban kerja & jam kerja, `Aksi Cepat`, dan `Penugasan Aktif`.
  - Seluruh grafik Recharts (`DecentWorkDonutChart`, `WorkHoursBarChart`, `WorkloadTrendAreaChart`, `PerformanceLineChart`, `DepartmentComparisonBarChart`) dibungkus `ResponsiveContainer` dan menggunakan `--ds-chart-*` + `ChartTooltipContent` bergaya overlay ADS.
- **Halaman Login (`LoginPage.jsx`):** Split-screen 50/50 dengan carousel 3 foto editorial (rotasi 3 detik, jeda hover, klik dot) di kiri dan kartu form ADS (`--ds-surface-raised`, border input `#8C8F97`, tombol primer `variant="default"`, akun demo cepat) di kanan.

### 5.3 Katalog Ekspor `src/components/workbalance/index.js` (22 Ekspor)
`AnimatedNumber`, `BrandLogo`, `ThemeSwitch`, `HeroBentoCard`, `PageHeader`, `KpiStatCard`, `StatusBadge`, `IssueKeyChip`, `DataTable`, `KanbanBoard`, `KanbanIssueCard`, `RowActionsMenu`, `DatePicker`, `MonthPicker`, `WeekPicker`, `FormSheet`, `ConfirmDialog`, `CommandMenu`, `TruncatedText`, `DecentWorkDonutChart`, `WorkHoursBarChart`, `WorkloadTrendAreaChart`, `PerformanceLineChart`, `DepartmentComparisonBarChart`.

---

## 6. Gate Kualitas & Verifikasi

Setiap perubahan pada `frontend/` wajib lolos 4 gerbang berikut:
1. **Audit Token Statis:** `0` em dash (`U+2014`) di `frontend/src/`, `0` hardcoded hex warna di luar `frontend/src/index.css` (di luar selector atribut SVG Recharts `[stroke='#fff']`/`[stroke='#ccc']` di `components/ui/chart.jsx`), `0` `oklch(`, dan `0` kelas palet Tailwind mentah.
2. **Build Produksi:** `Set-Location frontend; npm.cmd run build` selesai dengan exit code `0`.
3. **Privasi & Keamanan Frontend:** `RoleRouteGuard` aktif pada seluruh rute peran, `SurveysPage` menampilkan hanya agregat departemen pada tampilan manajer/admin (NFR-02).
4. **Verifikasi Visual Light & Dark Mode:** Pengujian langsung UI pada mode terang dan gelap tanpa overflow horizontal, kontras teks/Lozenge/grafik jelas, dan seluruh interaksi tabel/Kanban/drawer berjalan mulus.
