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
