/**
 * FARZii seed script
 * ----------------------
 * Deterministic (no faker), idempotent (full wipe first), fast (createMany +
 * a single bcrypt hash reused for every user).
 *
 * Run with: npx prisma db seed
 */
import { PrismaClient, Category, Condition, ItemStatus, NotificationType, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ---------- helpers ----------

const NOW = new Date();

/** A moment `days` days ago, offset by `minutes` for intra-day variety. */
function daysAgo(days: number, minutes = 0): Date {
  return new Date(NOW.getTime() - days * 86_400_000 + minutes * 60_000);
}

function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

/** Rupees -> paise. Prices are ALWAYS stored in paise (integer). */
const rs = (rupees: number): number => Math.round(rupees * 100);

/** Title -> stable slug for picsum seed URLs. */
function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// ---------- users ----------

interface SeedUser {
  id: string;
  email: string;
  name: string;
  hostel: string | null;
  bio: string | null;
  role: Role;
}

const HOSTELS = ["Hostel A", "Hostel B", "Hostel C", "Hostel D", "Hostel E", "Hostel F", "Hostel G", "Hostel H"];

const USERS: SeedUser[] = [
  { id: "usr_admin", email: "admin@svyasa-sas.edu.in", name: "Aditya Nair", hostel: null, bio: "FARZii moderation team. Report anything fishy and we will look into it.", role: Role.ADMIN },
  { id: "usr_rohan", email: "rohan.sharma@svyasa-sas.edu.in", name: "Rohan Sharma", hostel: "Hostel A", bio: "Final year Mech. Selling off everything before placement season ends.", role: Role.USER },
  { id: "usr_priya", email: "priya.patel@svyasa-sas.edu.in", name: "Priya Patel", hostel: "Hostel B", bio: "3rd year CSE. Books hoarder turned minimalist.", role: Role.USER },
  { id: "usr_arjun", email: "arjun.mehta@svyasa-sas.edu.in", name: "Arjun Mehta", hostel: "Hostel C", bio: "EEE senior. Fair prices, no timepass please.", role: Role.USER },
  { id: "usr_sneha", email: "sneha.reddy@svyasa-sas.edu.in", name: "Sneha Reddy", hostel: "Hostel D", bio: "Civil engg, badminton team. Graduating in May!", role: Role.USER },
  { id: "usr_karan", email: "karan.singh@svyasa-sas.edu.in", name: "Karan Singh", hostel: "Hostel E", bio: "MBA 2nd year. Everything listed is from my hostel room, pickup only.", role: Role.USER },
  { id: "usr_ananya", email: "ananya.iyer@svyasa-sas.edu.in", name: "Ananya Iyer", hostel: "Hostel F", bio: "ECE junior. DM on chat, I reply fast between classes.", role: Role.USER },
  { id: "usr_vikram", email: "vikram.joshi@svyasa-sas.edu.in", name: "Vikram Joshi", hostel: "Hostel G", bio: "Hostel G, room 214. Prices slightly negotiable for juniors.", role: Role.USER },
  { id: "usr_divya", email: "divya.nair@svyasa-sas.edu.in", name: "Divya Nair", hostel: "Hostel H", bio: "Biotech final year. Lab gear and books mostly.", role: Role.USER },
  { id: "usr_rahul", email: "rahul.gupta@svyasa-sas.edu.in", name: "Rahul Gupta", hostel: "Hostel A", bio: "Selling my JEE-era collection, all in good shape.", role: Role.USER },
  { id: "usr_ishita", email: "ishita.banerjee@svyasa-sas.edu.in", name: "Ishita Banerjee", hostel: "Hostel B", bio: "Design student. Aesthetic room stuff at throwaway prices.", role: Role.USER },
  { id: "usr_sid", email: "siddharth.rao@svyasa-sas.edu.in", name: "Siddharth Rao", hostel: "Hostel C", bio: "Cycling enthusiast, keep my gear well maintained.", role: Role.USER },
  { id: "usr_neha", email: "2102508741@svyasa-sas.edu.in", name: "Neha Agarwal", hostel: "Hostel D", bio: "2nd year fresher-friendly seller. Ping me anytime.", role: Role.USER },
  { id: "usr_aman", email: "aman.khan@svyasa-sas.edu.in", name: "Aman Khan", hostel: "Hostel E", bio: "Sports quota, cricket team. Genuine gear only.", role: Role.USER },
  { id: "usr_pooja", email: "pooja.desai@svyasa-sas.edu.in", name: "Pooja Desai", hostel: "Hostel F", bio: "Kitchen setup for sale — moving to a flat with a real kitchen finally.", role: Role.USER },
  { id: "usr_manish", email: "2203159826@svyasa-sas.edu.in", name: "Manish Yadav", hostel: null, bio: "Day scholar, can meet near main gate for handover.", role: Role.USER },
];

// non-admin users, used for cyclic seller assignment
const SELLERS = USERS.filter((u) => u.role === Role.USER);

// ---------- items ----------

interface SeedItem {
  id: string;
  title: string;
  description: string;
  priceRs: number; // rupees, converted to paise below
  category: Category;
  condition: Condition;
  status: ItemStatus;
}

const A = ItemStatus.ACTIVE;
const S = ItemStatus.SOLD;
const R = ItemStatus.RESERVED;
const { LIKE_NEW, GOOD, FAIR } = Condition;

const ITEMS: SeedItem[] = [
  // ---- BOOKS (8) ----
  { id: "itm_001", title: "HC Verma Vol 1 & 2 (barely used)", description: "Both volumes of Concepts of Physics. Barely used, no markings, binding intact. Perfect for first-years prepping fundamentals.", priceRs: 350, category: Category.BOOKS, condition: LIKE_NEW, status: A },
  { id: "itm_002", title: "RD Sharma Class 12 Maths", description: "Standard RD Sharma, some pencil solutions in margins (easily erasable). Cover slightly worn.", priceRs: 200, category: Category.BOOKS, condition: GOOD, status: S },
  { id: "itm_003", title: "Cengage JEE Advanced Maths set (5 books)", description: "Full Cengage maths series — Algebra, Calculus, Coordinate Geometry, Trigonometry, Vectors. Solved examples untouched.", priceRs: 600, category: Category.BOOKS, condition: GOOD, status: A },
  { id: "itm_004", title: "NCERT Physics 11 + 12 with handwritten notes", description: "All four NCERT physics books with my topper friend's margin notes. Gold for board prep.", priceRs: 150, category: Category.BOOKS, condition: FAIR, status: A },
  { id: "itm_005", title: "Made Easy GATE ECE postal booklets (full set)", description: "Complete Made Easy postal study material for GATE ECE 2025. Only theory booklets highlighted, workbooks fresh.", priceRs: 800, category: Category.BOOKS, condition: GOOD, status: A },
  { id: "itm_006", title: "Arihant JEE Main previous year papers (2010-2024)", description: "Chapterwise solved papers, latest edition. Bought this year, cleared JEE, don't need it anymore.", priceRs: 250, category: Category.BOOKS, condition: LIKE_NEW, status: A },
  { id: "itm_007", title: "Wren & Martin English Grammar", description: "Classic grammar book, useful for placement aptitude and CAT verbal. Good condition.", priceRs: 120, category: Category.BOOKS, condition: GOOD, status: A },
  { id: "itm_008", title: "Let Us C — Yashavant Kanetkar (17th ed)", description: "First-year C programming bible. Few dog-eared pages, otherwise clean.", priceRs: 100, category: Category.BOOKS, condition: FAIR, status: A },

  // ---- ELECTRONICS (8) ----
  { id: "itm_009", title: "Scientific calculator FX-991ES Plus", description: "Casio FX-991ES Plus, exam-approved model. Works perfectly, solar + battery. Selling because I got the 991EX.", priceRs: 700, category: Category.ELECTRONICS, condition: GOOD, status: S },
  { id: "itm_010", title: "boAt Rockerz 450 headphones", description: "Bluetooth on-ear headphones, ~8 months old. Battery still lasts a full day of lectures. With charging cable.", priceRs: 600, category: Category.ELECTRONICS, condition: GOOD, status: A },
  { id: "itm_011", title: "Extension board — 4 socket, 5m wire", description: "Heavy duty 4-socket extension with individual switches and 5 metre cord. Hostel room essential.", priceRs: 250, category: Category.ELECTRONICS, condition: LIKE_NEW, status: A },
  { id: "itm_012", title: "Study table lamp (warm + white light)", description: "LED table lamp with 3 brightness modes and flexible neck. USB powered.", priceRs: 300, category: Category.ELECTRONICS, condition: GOOD, status: A },
  { id: "itm_013", title: "Mi 20000mAh power bank", description: "Mi Power Bank 3i, 18W fast charging, 2 output ports. Holds charge well, no swelling.", priceRs: 800, category: Category.ELECTRONICS, condition: GOOD, status: S },
  { id: "itm_014", title: "TP-Link WiFi router (Archer C6)", description: "Dual band AC1200 router. Used one semester in hostel, hostel now has proper WiFi so selling.", priceRs: 550, category: Category.ELECTRONICS, condition: LIKE_NEW, status: A },
  { id: "itm_015", title: "Mini fridge 50L (Kelvinator)", description: "Single door 50L mini fridge, perfect for hostel room. Cools well, minor scratch on side. Reason: graduating.", priceRs: 4500, category: Category.ELECTRONICS, condition: FAIR, status: A },
  { id: "itm_016", title: "Kindle Paperwhite 10th gen (8GB)", description: "Backlit Kindle with case. Battery lasts weeks. Screen flawless, no dead pixels.", priceRs: 5000, category: Category.ELECTRONICS, condition: LIKE_NEW, status: R },

  // ---- FURNITURE (6) ----
  { id: "itm_017", title: "Study table + chair", description: "Engineered wood study table (3.5ft) with cushioned chair. Sturdy, no wobble. Buyer arranges pickup from Hostel A.", priceRs: 1800, category: Category.FURNITURE, condition: GOOD, status: A },
  { id: "itm_018", title: "Single bed mattress (4 inch)", description: "Sleepwell 4-inch foam mattress, single bed size (72x36). With washable cover, no stains.", priceRs: 1200, category: Category.FURNITURE, condition: GOOD, status: A },
  { id: "itm_019", title: "Plastic 3-shelf storage rack", description: "Nilkamal-style stackable 3-shelf rack. Great for books/shoes/kitchen stuff. Light and easy to carry.", priceRs: 600, category: Category.FURNITURE, condition: GOOD, status: S },
  { id: "itm_020", title: "Foldable bedside table", description: "Metal folding table, fits laptop + coffee mug. Folds flat under the bed.", priceRs: 450, category: Category.FURNITURE, condition: LIKE_NEW, status: A },
  { id: "itm_021", title: "Bean bag XL with beans", description: "XXL brown bean bag, freshly refilled beans last month. Most comfortable seat in the hostel wing.", priceRs: 900, category: Category.FURNITURE, condition: GOOD, status: R },
  { id: "itm_022", title: "Wooden bookshelf (4 shelves)", description: "Solid sheesham-finish bookshelf, holds 60+ books. Heavy — bring a friend for pickup.", priceRs: 1500, category: Category.FURNITURE, condition: FAIR, status: A },

  // ---- CYCLE (4) ----
  { id: "itm_023", title: "Hero Sprint cycle, serviced last month", description: "Hero Sprint 26T gear cycle. Full service done last month (new brake pads + chain lube). Smooth ride to academic block.", priceRs: 3500, category: Category.CYCLE, condition: GOOD, status: A },
  { id: "itm_024", title: "Btwin MyBike (Decathlon)", description: "Decathlon Btwin single speed, 1.5 years old. Tyres in great shape, comes with basket and bell.", priceRs: 4200, category: Category.CYCLE, condition: GOOD, status: A },
  { id: "itm_025", title: "Ladybird cycle for campus commute", description: "BSA Ladybird, well maintained, ideal for mess-to-class runs. Includes side stand and front basket.", priceRs: 2500, category: Category.CYCLE, condition: FAIR, status: S },
  { id: "itm_026", title: "Cycle helmet + chain lock combo", description: "Decathlon helmet (size M) plus a sturdy 4-digit combination chain lock. Both barely used.", priceRs: 400, category: Category.CYCLE, condition: LIKE_NEW, status: A },

  // ---- APPAREL (5) ----
  { id: "itm_027", title: "Lab coat size M (chemistry lab)", description: "White lab coat, size M, mandatory for chem/bio labs. Washed and ironed, one small ink mark on pocket.", priceRs: 250, category: Category.APPAREL, condition: GOOD, status: A },
  { id: "itm_028", title: "College hoodie XL (unofficial merch)", description: "Navy blue college hoodie, XL. Warm fleece lining, worn a handful of times.", priceRs: 400, category: Category.APPAREL, condition: LIKE_NEW, status: A },
  { id: "itm_029", title: "Placement blazer (size 38, charcoal)", description: "Charcoal grey formal blazer, size 38. Dry cleaned after placement season. Wore it thrice, got the offer, your turn.", priceRs: 1200, category: Category.APPAREL, condition: LIKE_NEW, status: A },
  { id: "itm_030", title: "Nike Revolution running shoes (UK 9)", description: "Nike Revolution 6, UK size 9. Used for morning runs one semester. Soles have plenty of life left.", priceRs: 1500, category: Category.APPAREL, condition: GOOD, status: A },
  { id: "itm_031", title: "Decathlon winter jacket (L)", description: "Quechua puffer jacket, size L. Survived two north-campus winters, still toasty. Zips all working.", priceRs: 900, category: Category.APPAREL, condition: GOOD, status: A },

  // ---- KITCHEN (5) ----
  { id: "itm_032", title: "Kettle + induction plate combo", description: "1.5L electric kettle plus 1200W induction plate. The complete hostel midnight-maggi setup. Both working perfectly.", priceRs: 900, category: Category.KITCHEN, condition: GOOD, status: A },
  { id: "itm_033", title: "Electric kettle 1.5L (Pigeon)", description: "Pigeon kettle, auto cut-off works. Descaled recently. Makes tea/maggi/soup — the hostel trinity.", priceRs: 450, category: Category.KITCHEN, condition: GOOD, status: S },
  { id: "itm_034", title: "Prestige induction cooktop 1200W", description: "Prestige PIC 20 induction. All presets working, cord intact. Selling with a free flat-bottom kadhai.", priceRs: 1400, category: Category.KITCHEN, condition: GOOD, status: A },
  { id: "itm_035", title: "Milton tiffin set (3 containers)", description: "Insulated Milton tiffin, 3 steel containers with carry bag. Keeps mess food warm till lab ends.", priceRs: 200, category: Category.KITCHEN, condition: FAIR, status: A },
  { id: "itm_036", title: "Steel utensils bundle (plates, mugs, spoons)", description: "2 plates, 2 mugs, bowl, spoons and a small knife. Everything a fresher room needs on day one.", priceRs: 250, category: Category.KITCHEN, condition: GOOD, status: A },

  // ---- SPORTS (4) ----
  { id: "itm_037", title: "Yonex badminton racket + shuttles", description: "Yonex GR 303 with fresh gutting, plus 3 usable nylon shuttles and full cover.", priceRs: 800, category: Category.SPORTS, condition: GOOD, status: A },
  { id: "itm_038", title: "Cosco football (size 5)", description: "Cosco Delta force size 5, holds air fine. Ground-side pickup after 6pm works best.", priceRs: 350, category: Category.SPORTS, condition: FAIR, status: S },
  { id: "itm_039", title: "Yoga mat 6mm with strap", description: "6mm NBR yoga mat, purple, with carrying strap. Sanitized. Used for a one-month resolution.", priceRs: 250, category: Category.SPORTS, condition: LIKE_NEW, status: A },
  { id: "itm_040", title: "SG Kashmir willow cricket bat", description: "SG full-size Kashmir willow, knocked in, grip replaced. Selling with free tennis balls.", priceRs: 1100, category: Category.SPORTS, condition: GOOD, status: A },

  // ---- STATIONERY (3) ----
  { id: "itm_041", title: "Engineering drafting kit (complete)", description: "Omega drafter, mini drafter clamp, set squares, compass box, roll-n-draw. Everything for EG course in one pouch.", priceRs: 400, category: Category.STATIONERY, condition: GOOD, status: A },
  { id: "itm_042", title: "Files, folders + graph book bundle", description: "6 practical files, 4 clear folders, 2 unused graph notebooks and a stapler. Take it all in one go.", priceRs: 100, category: Category.STATIONERY, condition: GOOD, status: A },
  { id: "itm_043", title: "A2 drawing board with clips", description: "Wooden A2 drawing board, smooth surface, with steel clips. Mandatory for first-year EG, useless after — hence selling.", priceRs: 350, category: Category.STATIONERY, condition: FAIR, status: A },

  // ---- OTHER (2) ----
  { id: "itm_044", title: "Yamaha F310 acoustic guitar", description: "Yamaha F310 with padded gig bag, capo and spare strings. Action set low, great beginner guitar. Small ding on the back.", priceRs: 5500, category: Category.OTHER, condition: GOOD, status: A },
  { id: "itm_045", title: "Hostel starter kit — mirror, bucket, hangers", description: "Wall mirror, 20L bucket + mug, 12 hangers, door hooks. The unglamorous essentials, all together for cheap.", priceRs: 300, category: Category.OTHER, condition: GOOD, status: A },
];

/** Deterministic seller for item at index i (never the admin). */
const sellerFor = (i: number): SeedUser => SELLERS[i % SELLERS.length];

/** Deterministic buyer for item at index i — offset 7 is coprime-ish with 15, never equals the seller. */
const buyerFor = (i: number): SeedUser => SELLERS[(i + 7) % SELLERS.length];

// ---------- conversations (hand-authored haggling threads) ----------

interface SeedThread {
  itemIdx: number; // index into ITEMS
  messages: { from: "buyer" | "seller"; body: string }[];
}

const THREADS: SeedThread[] = [
  {
    // itm_002 RD Sharma (SOLD)
    itemIdx: 1,
    messages: [
      { from: "buyer", body: "hi, is the RD Sharma still available?" },
      { from: "seller", body: "yes yes, available. barely any markings" },
      { from: "buyer", body: "bhai will you take 150? I'm a fresher, budget is tight 😅" },
      { from: "seller", body: "haha we've all been there. 180 final, it's basically new" },
      { from: "buyer", body: "done. location? I'm in Hostel C" },
      { from: "seller", body: "cool, mess gate at 6? I'll get the book" },
    ],
  },
  {
    // itm_009 FX-991ES (SOLD)
    itemIdx: 8,
    messages: [
      { from: "buyer", body: "calculator still there? need it before sessionals" },
      { from: "seller", body: "yep. solar panel and all keys working, can demo" },
      { from: "buyer", body: "will you take 600? paying today itself via UPI" },
      { from: "seller", body: "650 and it's yours, cover included" },
      { from: "buyer", body: "theek hai done, sending you my room no." },
    ],
  },
  {
    // itm_013 Mi power bank (SOLD)
    itemIdx: 12,
    messages: [
      { from: "buyer", body: "how old is the power bank? battery health ok?" },
      { from: "seller", body: "around a year. still charges my phone 4+ times full" },
      { from: "buyer", body: "700 last price? cash on pickup" },
      { from: "seller", body: "chalo done, come to Hostel E common room" },
    ],
  },
  {
    // itm_019 plastic rack (SOLD)
    itemIdx: 18,
    messages: [
      { from: "buyer", body: "is the rack easy to carry? I'm 2 hostels away" },
      { from: "seller", body: "super light, you can carry it with one hand" },
      { from: "buyer", body: "ok taking it at 600, no bargain. tonight works?" },
    ],
  },
  {
    // itm_033 electric kettle (SOLD)
    itemIdx: 32,
    messages: [
      { from: "buyer", body: "kettle working fine? no smell of burnt coil etc?" },
      { from: "seller", body: "all good, descaled it last week. makes perfect maggi water 😄" },
      { from: "buyer", body: "lol sold. 400 final?" },
      { from: "seller", body: "450 yaar, it's Pigeon not some local brand" },
      { from: "buyer", body: "fine fine 450. coming at 8" },
    ],
  },
  {
    // itm_038 Cosco football (SOLD)
    itemIdx: 37,
    messages: [
      { from: "buyer", body: "ball still holds air properly?" },
      { from: "seller", body: "yes, pumped it 2 weeks back, still firm" },
      { from: "buyer", body: "cool, 300?" },
      { from: "seller", body: "done. ground side gate after 6, I have practice till then" },
    ],
  },
  {
    // itm_023 Hero Sprint cycle (ACTIVE, ongoing negotiation, latest unread)
    itemIdx: 22,
    messages: [
      { from: "buyer", body: "hey! cycle looks clean. why selling?" },
      { from: "seller", body: "graduating this sem, can't take it home to Kerala" },
      { from: "buyer", body: "makes sense. gears all shifting fine?" },
      { from: "seller", body: "yes, serviced last month, new brake pads also" },
      { from: "buyer", body: "bhai will you take 3000? that's all I've got till mess refund" },
      { from: "seller", body: "3300 and I'll throw in the lock. genuinely can't go lower" },
      { from: "buyer", body: "hmm let me check with my roommate, we might split and share it" },
      { from: "buyer", body: "ok bhai 3300 done. tomorrow 5pm near main gate?" },
    ],
  },
  {
    // itm_016 Kindle (RESERVED)
    itemIdx: 15,
    messages: [
      { from: "buyer", body: "hi! is the kindle negotiable? seen it for 4.5k used elsewhere" },
      { from: "seller", body: "those are usually without case + scratched screens. mine is spotless" },
      { from: "buyer", body: "fair. 4700 and you hold it till Friday? stipend comes then" },
      { from: "seller", body: "ok I'll mark it reserved for you. Friday evening latest" },
      { from: "buyer", body: "thank you!! you're the best senior ever" },
      { from: "seller", body: "haha just get me the cash before someone offers 5k 😆" },
    ],
  },
];

// ---------- main ----------

async function main() {
  console.log("FARZii seed starting...");

  // 1. Wipe everything, children before parents (FK-safe order).
  console.log("Wiping existing data...");
  // Marketing models
  await prisma.marketingMedia.deleteMany();
  await prisma.greetingTemplate.deleteMany();
  await prisma.dealOfDay.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.siteConfig.deleteMany();
  // Core models
  await prisma.notification.deleteMany();
  await prisma.report.deleteMany();
  await prisma.review.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.itemImage.deleteMany();
  await prisma.item.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.campus.deleteMany();

  // 1b. Campuses — S-VYASA is the founding campus. Admin adds more in-app.
  const SVYASA_CAMPUS_ID = "cmp_svyasa";
  await prisma.campus.create({
    data: {
      id: SVYASA_CAMPUS_ID,
      name: "S-VYASA School of Advanced Studies",
      slug: "svyasa",
      emailDomains: ["svyasa-sas.edu.in"],
      active: true,
      visibleCampusIds: [], // isolated by default — admin can open cross-campus later
    },
  });

  // 2. Users — hash once (12 rounds), reuse for all.
  console.log("Hashing password (bcrypt, 12 rounds) once...");
  const passwordHash = await bcrypt.hash("Password123!", 12);

  await prisma.user.createMany({
    data: USERS.map((u, i) => ({
      id: u.id,
      email: u.email,
      passwordHash,
      name: u.name,
      university: "S-VYASA School of Advanced Studies",
      campusId: SVYASA_CAMPUS_ID,
      hostel: u.hostel,
      bio: u.bio,
      role: u.role,
      emailVerified: true,
      createdAt: daysAgo(60 - i * 2, i * 17),
    })),
  });

  // 3. Items — createdAt spread over the past 30 days; SOLD items get soldAt.
  const itemCreatedAt = ITEMS.map((_, i) => daysAgo((i * 13) % 30, (i * 41) % 720));

  await prisma.item.createMany({
    data: ITEMS.map((it, i) => {
      const createdAt = itemCreatedAt[i];
      let soldAt: Date | null = null;
      if (it.status === ItemStatus.SOLD) {
        const candidate = addDays(createdAt, 3 + (i % 3));
        soldAt = candidate < NOW ? candidate : daysAgo(0, -(i % 5) * 60 - 90); // clamp into the past
        if (soldAt > NOW) soldAt = addMinutes(NOW, -120);
      }
      return {
        id: it.id,
        sellerId: sellerFor(i).id,
        campusId: SVYASA_CAMPUS_ID,
        title: it.title,
        description: it.description,
        price: rs(it.priceRs), // paise
        category: it.category,
        condition: it.condition,
        status: it.status,
        createdAt,
        soldAt,
      };
    }),
  });

  // 4. Item images — 1 to 4 per item, sequential positions, unique picsum slugs.
  const imageRows: { itemId: string; url: string; position: number }[] = [];
  ITEMS.forEach((it, i) => {
    const count = (i % 4) + 1;
    const slug = slugify(it.title);
    for (let p = 0; p < count; p++) {
      imageRows.push({
        itemId: it.id,
        url: `https://picsum.photos/seed/${slug}-${p + 1}/800/600`,
        position: p,
      });
    }
  });
  await prisma.itemImage.createMany({ data: imageRows });

  // 5. Favorites — 30 unique (user, item) pairs, never on the user's own item.
  //    Strides 5 (mod 16 users) and 11 (mod 45 items) are coprime with their
  //    moduli, so this walk covers the space deterministically.
  const favRows: { userId: string; itemId: string; createdAt: Date }[] = [];
  const favSeen = new Set<string>();
  for (let step = 0; favRows.length < 30 && step < 600; step++) {
    const user = USERS[(step * 5 + 1) % USERS.length];
    const idx = (step * 11 + 3) % ITEMS.length;
    const item = ITEMS[idx];
    if (sellerFor(idx).id === user.id) continue; // never favorite own item
    const key = `${user.id}:${item.id}`;
    if (favSeen.has(key)) continue;
    favSeen.add(key);
    favRows.push({
      userId: user.id,
      itemId: item.id,
      createdAt: addMinutes(itemCreatedAt[idx], 180 + step * 53),
    });
  }
  await prisma.favorite.createMany({ data: favRows });

  // 6. Conversations + messages — alternate buyer/seller, all read except the
  //    latest message in each thread.
  const convRows: { id: string; itemId: string; buyerId: string; sellerId: string; createdAt: Date }[] = [];
  const msgRows: { conversationId: string; senderId: string; body: string; createdAt: Date; readAt: Date | null }[] = [];

  THREADS.forEach((thread, t) => {
    const item = ITEMS[thread.itemIdx];
    const seller = sellerFor(thread.itemIdx);
    const buyer = buyerFor(thread.itemIdx);
    const convId = `conv_${String(t + 1).padStart(2, "0")}`;
    const convStart = addMinutes(itemCreatedAt[thread.itemIdx], 1440 + t * 200); // ~a day after listing

    convRows.push({ id: convId, itemId: item.id, buyerId: buyer.id, sellerId: seller.id, createdAt: convStart });

    thread.messages.forEach((m, mi) => {
      const isLast = mi === thread.messages.length - 1;
      const sentAt = addMinutes(convStart, mi * 37);
      msgRows.push({
        conversationId: convId,
        senderId: m.from === "buyer" ? buyer.id : seller.id,
        body: m.body,
        createdAt: sentAt,
        readAt: isLast ? null : addMinutes(sentAt, 5), // latest stays unread
      });
    });
  });

  await prisma.conversation.createMany({ data: convRows });
  await prisma.message.createMany({ data: msgRows });

  // 7. Reviews — only on SOLD items, written by the conversation buyer (threads
  //    0-5 are the sold-item threads). First four also get a seller->buyer
  //    review, giving 10 total. @@unique(reviewerId, itemId) holds since the
  //    two reviewers per item differ.
  const soldThreads = THREADS.slice(0, 6);
  const buyerComments = [
    "Book was exactly as described, smooth deal. Thanks bhaiya!",
    "Calculator works perfectly, saved me before sessionals.",
    "Battery holds up as promised. Quick and easy pickup.",
    "Rack was clean and sturdy. Straightforward seller.",
    "Kettle works great, maggi supply secured. Recommended senior!",
    "Ball in decent shape for the price. Fair deal.",
  ];
  const sellerComments = [
    "Punctual buyer, paid on the spot. Deal with confidence.",
    "Smooth transaction, no unnecessary haggling drama.",
    "Polite junior, showed up on time. Recommended.",
    "Quick pickup, instant UPI. Great buyer.",
  ];
  const buyerRatings = [5, 5, 4, 4, 5, 3];
  const sellerRatings = [5, 4, 5, 4];

  const reviewRows: {
    reviewerId: string; reviewedUserId: string; itemId: string;
    rating: number; comment: string; createdAt: Date;
  }[] = [];

  soldThreads.forEach((thread, t) => {
    const item = ITEMS[thread.itemIdx];
    const seller = sellerFor(thread.itemIdx);
    const buyer = buyerFor(thread.itemIdx);
    const reviewAt = addMinutes(itemCreatedAt[thread.itemIdx], 1440 * 5 + t * 300);
    reviewRows.push({
      reviewerId: buyer.id,
      reviewedUserId: seller.id,
      itemId: item.id,
      rating: buyerRatings[t],
      comment: buyerComments[t],
      createdAt: reviewAt,
    });
    if (t < 4) {
      reviewRows.push({
        reviewerId: seller.id,
        reviewedUserId: buyer.id,
        itemId: item.id,
        rating: sellerRatings[t],
        comment: sellerComments[t],
        createdAt: addMinutes(reviewAt, 90),
      });
    }
  });
  await prisma.review.createMany({ data: reviewRows });

  // 8. Notifications — 12, varied types, sensible payloads, mixed read state.
  const heroThread = THREADS[6]; // Hero Sprint, latest message unread
  const kindleThread = THREADS[7];
  const notifRows = [
    {
      userId: sellerFor(heroThread.itemIdx).id,
      type: NotificationType.NEW_MESSAGE,
      payload: { conversationId: "conv_07", itemId: "itm_023", fromUserId: buyerFor(heroThread.itemIdx).id, preview: "ok bhai 3300 done. tomorrow 5pm near main gate?" },
      readAt: null,
      createdAt: daysAgo(0, -30),
    },
    {
      userId: sellerFor(kindleThread.itemIdx).id,
      type: NotificationType.NEW_MESSAGE,
      payload: { conversationId: "conv_08", itemId: "itm_016", fromUserId: buyerFor(kindleThread.itemIdx).id, preview: "thank you!! you're the best senior ever" },
      readAt: null,
      createdAt: daysAgo(1, 45),
    },
    {
      userId: sellerFor(0).id, // HC Verma seller
      type: NotificationType.ITEM_FAVORITED,
      payload: { itemId: "itm_001", itemTitle: "HC Verma Vol 1 & 2 (barely used)", byUserId: USERS[6].id },
      readAt: daysAgo(2, 10),
      createdAt: daysAgo(2, 0),
    },
    {
      userId: sellerFor(22).id, // Hero Sprint seller
      type: NotificationType.ITEM_FAVORITED,
      payload: { itemId: "itm_023", itemTitle: "Hero Sprint cycle, serviced last month", byUserId: USERS[3].id },
      readAt: null,
      createdAt: daysAgo(1, 200),
    },
    {
      userId: sellerFor(43).id, // guitar seller
      type: NotificationType.ITEM_FAVORITED,
      payload: { itemId: "itm_044", itemTitle: "Yamaha F310 acoustic guitar", byUserId: USERS[10].id },
      readAt: daysAgo(3, 20),
      createdAt: daysAgo(3, 0),
    },
    {
      userId: sellerFor(1).id, // RD Sharma seller
      type: NotificationType.ITEM_SOLD,
      payload: { itemId: "itm_002", itemTitle: "RD Sharma Class 12 Maths", pricePaise: rs(200) },
      readAt: daysAgo(8, 30),
      createdAt: daysAgo(8, 0),
    },
    {
      userId: sellerFor(8).id, // calculator seller
      type: NotificationType.ITEM_SOLD,
      payload: { itemId: "itm_009", itemTitle: "Scientific calculator FX-991ES Plus", pricePaise: rs(700) },
      readAt: daysAgo(6, 15),
      createdAt: daysAgo(6, 0),
    },
    {
      userId: sellerFor(1).id,
      type: NotificationType.REVIEW_RECEIVED,
      payload: { itemId: "itm_002", fromUserId: buyerFor(1).id, rating: 5, comment: "Book was exactly as described, smooth deal. Thanks bhaiya!" },
      readAt: daysAgo(5, 10),
      createdAt: daysAgo(5, 0),
    },
    {
      userId: sellerFor(32).id, // kettle seller
      type: NotificationType.REVIEW_RECEIVED,
      payload: { itemId: "itm_033", fromUserId: buyerFor(32).id, rating: 5, comment: "Kettle works great, maggi supply secured. Recommended senior!" },
      readAt: null,
      createdAt: daysAgo(2, 120),
    },
    {
      userId: USERS[13].id,
      type: NotificationType.SYSTEM,
      payload: { title: "Welcome to FARZii!", message: "Complete your profile and add your hostel so buyers can find you for pickups." },
      readAt: daysAgo(20, 5),
      createdAt: daysAgo(21, 0),
    },
    {
      userId: USERS[4].id,
      type: NotificationType.SYSTEM,
      payload: { title: "Semester-end rush is on", message: "Listings with 3+ photos sell 2x faster. Add photos to your active items!" },
      readAt: null,
      createdAt: daysAgo(4, 0),
    },
    {
      userId: sellerFor(12).id, // power bank seller
      type: NotificationType.ITEM_SOLD,
      payload: { itemId: "itm_013", itemTitle: "Mi 20000mAh power bank", pricePaise: rs(800) },
      readAt: daysAgo(7, 40),
      createdAt: daysAgo(7, 30),
    },
  ];
  await prisma.notification.createMany({ data: notifRows });

  // 9. One open report — reporter must not be the item's seller.
  await prisma.report.create({
    data: {
      reporterId: USERS[9].id, // rahul — not the seller of itm_015 (index 14 -> seller 15th non-admin)
      itemId: "itm_015", // mini fridge
      reason:
        "Seller is asking for a 50% advance via UPI before even showing the fridge. Refused to meet in person. Looks like a scam listing.",
      status: "OPEN",
    },
  });

  // 10. Marketing seed data — splash screen, announcements, deals, greetings, toasts.
  console.log("Seeding marketing features...");

  // 10a. SiteConfig — splash screen + activity toasts + greetings master config
  await prisma.siteConfig.create({
    data: {
      id: "global",
      // Splash screen
      splashEnabled: true,
      splashLogoUrl: null, // uses default FARZii logo
      splashTagline: "Buy. Sell. Repeat.",
      splashBgColor: "#09090b",
      splashAccentColor: "#22c55e",
      splashDurationMs: 2200,
      splashAnimation: "typewriter",
      // Activity toasts
      activityToastsEnabled: true,
      activityToastTypes: ["new_listing", "item_sold", "signup"],
      activityToastInterval: 12,
      activityToastMax: 8,
      // Greetings
      greetingEnabled: true,
      // Category icons
      categoryAnimEnabled: true,
      categoryAnimStyle: "bounce",
      categoryColors: {
        books: "#3b82f6",
        electronics: "#8b5cf6",
        cycle: "#10b981",
        furniture: "#f59e0b",
        kitchen: "#ef4444",
        sports: "#06b6d4",
        apparel: "#ec4899",
        stationery: "#f97316",
        other: "#6b7280",
      },
      // Theme toggle
      themeToggleAnimated: true,
      themeToggleStyle: "spin",
      defaultTheme: "system",
      themeToggleVisible: true,
      // Skeleton shimmer
      shimmerEnabled: true,
      shimmerSpeed: "normal",
      shimmerStyle: "sweep",
    },
  });

  // 10b. Announcements — 3 sample announcements
  await prisma.announcement.createMany({
    data: [
      {
        id: "ann_semester_sale",
        text: "🎉 Semester-end clearance — 45 items sold this week! List yours before everyone leaves.",
        emoji: "🎉",
        linkUrl: "/sell",
        linkLabel: "List now →",
        bgColor: "#16a34a",
        textColor: "#ffffff",
        campusId: null,
        priority: 10,
        active: true,
        startsAt: daysAgo(1),
        expiresAt: addDays(NOW, 7),
      },
      {
        id: "ann_electronics",
        text: "📱 New: Electronics category is 🔥 this week — 12 new gadgets listed in 24 hours!",
        emoji: "📱",
        linkUrl: "/browse?category=ELECTRONICS",
        linkLabel: "Browse →",
        bgColor: "#2563eb",
        textColor: "#ffffff",
        campusId: null,
        priority: 5,
        active: true,
        startsAt: daysAgo(0),
        expiresAt: addDays(NOW, 3),
      },
      {
        id: "ann_weekend",
        text: "🚲 Weekend pickup hours: Sat-Sun 10am–6pm at Main Gate. Happy trading!",
        emoji: "🚲",
        linkUrl: null,
        linkLabel: null,
        bgColor: "#7c3aed",
        textColor: "#ffffff",
        campusId: null,
        priority: 3,
        active: true,
        startsAt: daysAgo(2),
        expiresAt: null,
      },
    ],
  });

  // 10c. Deal of the Day — feature the Yamaha guitar (itm_044)
  await prisma.dealOfDay.create({
    data: {
      id: "deal_guitar",
      itemId: "itm_044", // Yamaha F310 acoustic guitar — ₹5,500
      badgeText: "🔥 DEAL OF THE DAY",
      glowColor: "#f59e0b",
      expiresAt: addDays(NOW, 1), // 24 hours from now
      active: true,
      campusId: null,
    },
  });

  // 10d. Greeting templates — 6 time slots with friendly Indian campus vibes
  await prisma.greetingTemplate.createMany({
    data: [
      {
        id: "greet_morning",
        timeSlot: "morning",
        text: "Good morning, {{name}}! ☀️",
        subtext: "{{count}} fresh items listed since yesterday. Grab them before class!",
        emoji: "☀️",
        active: true,
        priority: 10,
      },
      {
        id: "greet_afternoon",
        timeSlot: "afternoon",
        text: "Hey {{name}}, lunch break browsing? 🍽️",
        subtext: "{{count}} new listings today — perfect timing to find a deal.",
        emoji: "🍽️",
        active: true,
        priority: 10,
      },
      {
        id: "greet_evening",
        timeSlot: "evening",
        text: "Evening browse, {{name}}? 🌙",
        subtext: "{{count}} items added today. Post-class shopping = best shopping.",
        emoji: "🌙",
        active: true,
        priority: 10,
      },
      {
        id: "greet_night",
        timeSlot: "night",
        text: "Night owl mode, {{name}}? 🦉",
        subtext: "Late-night scrollers always find the best deals. {{count}} new today.",
        emoji: "🦉",
        active: true,
        priority: 10,
      },
      {
        id: "greet_return",
        timeSlot: "return",
        text: "Welcome back, {{name}}! 👋",
        subtext: "You missed {{count}} new listings since your last visit.",
        emoji: "👋",
        active: true,
        priority: 5,
      },
      {
        id: "greet_post_purchase",
        timeSlot: "post_purchase",
        text: "Great deal, {{name}}! 🎉",
        subtext: "Now that you've got the knack — list something you don't need?",
        emoji: "🎉",
        active: true,
        priority: 5,
      },
    ],
  });

  console.log("Marketing seed complete: splash config, 3 announcements, 1 deal, 6 greetings.");

  // ── Marketing Media (promo carousel) ──
  await prisma.marketingMedia.createMany({
    data: [
      {
        id: "promo_1",
        title: "🎓 Semester Sale — Up to 50% off textbooks!",
        mediaUrl: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=1200&h=400&fit=crop",
        mediaType: "image",
        linkUrl: "/browse?category=books",
        linkLabel: "Browse Books →",
        position: 0,
        active: true,
      },
      {
        id: "promo_2",
        title: "🚲 Ride into the new year — Cycles from ₹999",
        mediaUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=1200&h=400&fit=crop",
        mediaType: "image",
        linkUrl: "/browse?category=cycle",
        linkLabel: "Shop Cycles →",
        position: 1,
        active: true,
      },
    ],
  });

  console.log("Promo carousel: 2 sample banners seeded.");

  // 11. Summary.
  const [users, items, itemImages, favorites, conversations, messages, reviews, notifications, reports, refreshTokens, verificationTokens, siteConfigs, announcements, dealsOfDay, greetingTemplates, marketingMedia] =
    await Promise.all([
      prisma.user.count(),
      prisma.item.count(),
      prisma.itemImage.count(),
      prisma.favorite.count(),
      prisma.conversation.count(),
      prisma.message.count(),
      prisma.review.count(),
      prisma.notification.count(),
      prisma.report.count(),
      prisma.refreshToken.count(),
      prisma.verificationToken.count(),
      prisma.siteConfig.count(),
      prisma.announcement.count(),
      prisma.dealOfDay.count(),
      prisma.greetingTemplate.count(),
      prisma.marketingMedia.count(),
    ]);

  const byStatus = await prisma.item.groupBy({ by: ["status"], _count: true });

  console.log("\nSeed complete. Row counts:");
  console.table({
    User: users,
    Item: items,
    ItemImage: itemImages,
    Favorite: favorites,
    Conversation: conversations,
    Message: messages,
    Review: reviews,
    Notification: notifications,
    Report: reports,
    RefreshToken: refreshTokens,
    VerificationToken: verificationTokens,
    "── Marketing ──": "──",
    SiteConfig: siteConfigs,
    Announcement: announcements,
    DealOfDay: dealsOfDay,
    GreetingTemplate: greetingTemplates,
    MarketingMedia: marketingMedia,
  });
  console.log("Item status breakdown:", byStatus.map((s) => `${s.status}=${s._count}`).join(", "));
  console.log('\nAll users share the password "Password123!" (admin: admin@svyasa-sas.edu.in)');
  console.log("Marketing: 3 announcements, 1 deal of the day (Yamaha guitar), 6 greetings, 2 promo banners.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
