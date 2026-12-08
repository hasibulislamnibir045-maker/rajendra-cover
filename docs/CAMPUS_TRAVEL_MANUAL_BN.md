# Rajendra Campus Travel — ব্যবহার নির্দেশিকা

লিংক: `/travel/index.html` (Student Hub-এর হোমে "Campus Travel" বাটন)। এটি কাল্পনিক/বিনোদনমূলক সিস্টেম, সরকারি নথি নয়।

## প্রথম সেটআপ (একবার)
1. Supabase SQL Editor-এ `supabase/migrations/0010_campus_travel.sql` চালান (আবার চালালেও সমস্যা নেই)। এতে টেবিল, নিরাপত্তা, ১৬ বিভাগ ও দূতাবাস, ১৪টি বাংলাদেশ গন্তব্য এবং `travel` স্টোরেজ বাকেট তৈরি হয়।
2. যিনি Student Hub-এর অ্যাডমিন তিনিই Main Admin। আরও Main Admin: `/admin` → Users & Permissions।
3. Embassy Admin: `/admin` → Departments → Manage → Profile → ইমেইল দিয়ে Assign admin।

## শিক্ষার্থী
- সাইন-আপ/লগইন → **My Passport** → তথ্য ও ছবি দিয়ে আবেদন → Main Admin অনুমোদন দিলে `RC-YYYY-NNNNNN` পাসপোর্ট ও স্থায়ী QR।
- **Upcoming Tours** → ট্যুরে Apply → ভিসা অনুমোদন (অনুমোদন মানেই অংশগ্রহণ নিশ্চিত নয়) → পেমেন্ট (bKash/Nagad, TrxID) → সিট ও টিকিট (QR সহ PDF)।
- ট্যুর পেজে Journey Timeline ও লাইভ প্রগ্রেস। ট্যুর শেষে স্ট্যাম্প, সার্টিফিকেট, Travel History।

## Embassy Admin (বিভাগ)
- `/embassy-admin` → **Create Tour** (৮ ধাপ: Basic → Destination → Schedule → Registration → Payment → Transport → Journey → Publish)।
- গন্তব্য না থাকলে **+ ADD NEW DESTINATION**: স্ট্যাম্প ৩ ভাবে (Pre-designed / Auto / Custom)। চাইলে Main Admin-এর কাছে লাইব্রেরির জন্য জমা।
- ট্যুর ম্যানেজ (`/manage/<id>`): Applications (ভিসা), Payments (যাচাই), Cohort, Buses & Seats, Journey, Scanners, Hotels, Finance, Updates, Complete।

## রেজিস্ট্রেশন বন্ধ ও কোহর্ট ফ্রিজ
Cohort ট্যাবে বেসলাইন বাছুন: **Visa-Approved** বা **Payment-Verified** → Close & Freeze (একবারই)। এরপর Original Cohort স্থির থাকে। পরে ম্যানুয়ালি যোগ করলে Current Active বাড়ে; Withdraw করলে কারণসহ রেকর্ড থাকে। প্রগ্রেসের হার Current Active দিয়ে হিসাব হয়।

## বাস ও টিকিট
সিট ম্যাপ: সবুজ = খালি, হলুদ = রিজার্ভ, লাল = কনফার্মড, ধূসর = বন্ধ। সিটে ক্লিক → শিক্ষার্থী বসান → Confirm ticket। একই সিট দু'জনকে দেওয়া যায় না।

## স্ক্যানার
1. Scanners ট্যাবে ইমেইল দিয়ে Scanner Manager যোগ (চেকপয়েন্ট নির্দিষ্ট করা যায়)।
2. তিনি `/scanner` খুলে ট্যুর ও চেকপয়েন্ট বেছে ক্যামেরা চালু করেন; ভিসা/টিকিট QR স্ক্যান → ✔ Verified / ⚠ Already scanned / ✖ Failed।
3. ইন্টারনেট না থাকলে স্ক্যান ডিভাইসে **PENDING OFFLINE** থাকে; নেট এলে স্বয়ংক্রিয় সিঙ্ক।
4. Scanners ট্যাবে মনিটর: Online/Idle/Offline ও প্রতি স্ক্যানারের সংখ্যা।
একাধিক ফোনে একসাথে চলে; একই শিক্ষার্থী একই চেকপয়েন্টে দু'বার গণনা হয় না।

## ট্যুর সম্পন্ন
Complete ট্যাব → বাদ দিতে/স্ক্যান ছাড়াই অনুমতি দিতে টিক দিন → Complete। শুধু যাচাইকৃত অংশগ্রহণকারীরা স্ট্যাম্প, সার্টিফিকেট ও অ্যাচিভমেন্ট পান।

## Main Admin প্যানেল (`/admin`)
Overview (চার্ট), Passports অনুমোদন, বিভাগ/দূতাবাস, সব ট্যুর, গন্তব্য লাইব্রেরি অনুমোদন, Finance, Users, Activity Log, Website (ব্যানার/হিরো লেখা)।

## সমস্যা হলে
Ctrl+F5 দিন; SQL চালানো হয়েছে কিনা দেখুন। গন্তব্যের ছবি আপলোড না করলে স্বয়ংক্রিয় গ্রেডিয়েন্ট আর্ট দেখায়।

## নতুন (v2) — ডিজাইন ও ফিচার
- **SQL:** `0010` এর পর `supabase/migrations/0011_travel_v2.sql` চালান (আবার চালানো নিরাপদ)।
- **হোম:** সিনেমাটিক হিরো, অ্যানিমেটেড পরিসংখ্যান, ফিচার্ড ট্যুর, বাংলাদেশ ইন্টারেক্টিভ ম্যাপ, এম্বাসি, জার্নি টাইমলাইন, মেমোরি, লিডারবোর্ড, পাসপোর্ট শোকেস। মোবাইলে নিচে বটম নেভিগেশন।
- **গন্তব্য:** ফিল্টার (Hills, Beaches, Nature, Heritage, Adventure), সার্চ, ♥ ফেভারিট; বিস্তারিত পেজে বাজেট, মৌসুম, অ্যাকটিভিটি, গ্যালারি, ম্যাপ, সম্পর্কিত গন্তব্য। Main Admin → Destinations → Edit থেকে এসব তথ্য দিন (ছবি না দিলে স্বয়ংক্রিয় ল্যান্ডস্কেপ আর্ট)।
- **ট্যুর পেজ:** ইটিনারারি, প্যাকেজ (কী আছে/নেই), বাজেট, খালি সিট, ডেডলাইন, আয়োজক, নির্দেশিকা, গ্যালারি, অংশগ্রহণকারী। এগুলো ট্যুর উইজার্ডের Schedule ধাপে লিখুন।
- **এম্বাসি পেজ:** কর্মকর্তা, ঘোষণা, আসন্ন/পূর্বের ট্যুর, গ্যালারি, ভ্রমণকারী, রিভিউ (ট্যুর শেষ করলেই রিভিউ দেওয়া যায়), অর্জন।
- **পাসপোর্ট:** কভার খুলে পাতা উল্টানো (সোয়াইপও চলে); নতুন Achievements পাতা।
- **Memories:** ছবি/ভিডিও লিংক/গল্প আপলোড; Main Admin বা ট্যুর ম্যানেজার অনুমোদন দিলে প্রকাশ হয়।
- **লিডারবোর্ড:** ট্যুর ১০০, নতুন গন্তব্য ২৫, ব্যাজ ৫০ পয়েন্ট; ব্যক্তি ও বিভাগভিত্তিক র‍্যাঙ্ক।

## রোল (ডেটাবেস দিয়ে সুরক্ষিত)
ট্যুর ম্যানেজ → **Team** ট্যাবে ইমেইল দিয়ে রোল দিন (শুধু Embassy/Main Admin দিতে পারেন):
- **Tour Organizer:** পুরো ট্যুর ম্যানেজ
- **Finance Manager:** শুধু পেমেন্ট যাচাই ও ফিনান্স
- **Travel Coordinator:** সিট, টিকিট, উপস্থিতি, স্ক্যানার

---

## নতুন: Control Center, Passport Studio, Embassy Dashboard (migration 0012)

**আগে Supabase SQL Editor-এ `0012_travel_cms.sql` চালান** (0010, 0011-এর পর; বারবার চালালে সমস্যা নেই)।

### Super Admin Control Center (`#/admin`)
- বাম sidebar (ছোট/বড় করা যায়), উপরে search (Ctrl+K), 🔔 pending approval, profile menu।
- **Dashboard**: KPI, chart, pending approvals (এক ক্লিকে Approve), activity, quick actions। "Customize widgets" দিয়ে widget উপর-নিচ/লুকানো — ডাটাবেসে সেভ হয়।
- **Website Content / Theme Studio / Navigation / Homepage Sections**: নাম, লোগো, রং, ফন্ট, মেনু, হোমের প্রতিটি section (দেখানো/লুকানো, ক্রম বদল, লেখা, ছবি আপলোড, নতুন banner)। **Save draft → Preview → Publish**। প্রতি Publish-এ version জমে; Versions থেকে Restore করা যায়।
- **Passport Studio**: কভারের রং/লোগো/ছবি/লেখা, কাগজ, ফন্ট, watermark (জল ছাপ), ১০ পাতার নাম/বন্ধ/ব্যাকগ্রাউন্ড। Live preview (একক পাতা / spread / পুরো বই)। ছবি আপলোড করলে নিজে থেকে ফ্রেমে বসে যায়। ডিজাইন বদলালে স্টুডেন্টের ডাটা বদলায় না।
- **Embassy Accounts**: আবেদন Approve/Reject, Suspend/Reactivate, Admin যোগ। **Roles & Permissions**: Finance/Coordinator/Organizer কী পারবে তা টগল (ডাটাবেসে বলবৎ)। **Notification Center**: সবাইকে/Embassy-কে নোটিফিকেশন। Passports & Renewals, Students, Tours, Destinations, Payments, Analytics, Audit Logs, Versions।
- Visa/Stamp/Ticket/Certificate/ID Studio — পরের আপডেটে (এখন আগের টেমপ্লেট কাজ করছে)।

### ১০ পাতার Digital Passport
কভারে কলেজ লোগো, PASSPORT, RAJENDRA COLLEGE, নিচে "entertainment only" লাইন। ডেস্কটপে দুই পাতার spread, মোবাইলে এক পাতা + swipe, page-turn অ্যানিমেশন। পাতা: ১ Identity, ২ Personal, ৩ Authorization, ৪ Visa, ৫ History, ৬ Stamps, ৭ Memories, ৮ Achievements, ৯ Certificates, ১০ Summary।
- প্রতিটি ট্যুরের জন্য Stamp পাতায় একটি সারি, ৫টি seal: Visa → Immigration → Arrival → Return → Destination। Embassy visa approve করলে Visa seal, Immigration/Arrival স্ক্যান হলে সেই seal বসে।
- এক বুকলেটে ৫টি ট্যুর। পূর্ণ হলে ১০ পাতার page-এ **Apply for renewal** → Super Admin approve করলে নতুন ১০ পাতার বুকলেট (Booklet 2)। Emergency contact/ঠিকানা/রক্তের গ্রুপ আবেদনে যোগ হয়েছে।

### Embassy
- `#/embassy-apply`: প্রতিনিধি আবেদন করে (বিভাগ, নাম, officials-এর ছবিসহ)। Super Admin approve না করলে Embassy চালু হয় না।
- আলাদা Embassy Dashboard (নিজস্ব sidebar): Overview (KPI, pending tasks, officials-এর ছবি), My tours, Applications (visa approve), Visa records, Travelers, Seats, Announcements, Gallery, Memories, Profile & officials, **Department branding** (নিজের রং/banner/tagline — public embassy page-ও সেই রঙে), Team, Reports (CSV)।
- Embassy admin শুধু নিজের বিভাগ চালাতে পারে; সাইট ডিজাইন/Passport Studio পায় না।
