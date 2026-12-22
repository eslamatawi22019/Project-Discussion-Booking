
"use strict";

/* =====================================================
   1) البيانات والإعدادات
   هون بحط بيانات المساقات والمحاضرين وإعدادات الدوام
   عشان أقدر أعدلها بسهولة من مكان واحد
   ===================================================== */

// إعدادات الدوام، وكل الأوقات بنظام 24 ساعة
const settings = {
  workStart: "08:00",       // بداية الدوام
  workEnd: "15:00",         // نهاية الدوام
  breakStart: "11:00",      // بداية الاستراحة
  breakEnd: "12:00",        // نهاية الاستراحة
  slotMinutes: 20,          // مدة كل موعد بالدقائق
  studentIdLength: 8        // عدد أرقام الرقم الجامعي
};

// بيانات المساقات، وكل مساق مربوط بالمحاضر الخاص فيه
const courses = [
  {
    id: "MIS231",
    code: "MIS 231",
    name: "تصميم وإدارة مواقع الإنترنت",
    lecturerIds: ["osama"]
  },
  {
    id: "MIS232",
    code: "MIS 232",
    name: "نظم إدارة قواعد البيانات",
    lecturerIds: ["basel"]
  },
  {
    id: "MIS331",
    code: "MIS 331",
    name: "البرمجة الشيئية",
    lecturerIds: ["shams"]
  }
];

// بيانات المحاضرين والأيام المتاحة لكل واحد منهم
// التاريخ مكتوب بصيغة السنة-الشهر-اليوم
const lecturers = [
  {
    id: "osama",
    name: "د. أسامة إنشاصي",
    days: ["2027-01-10", "2027-01-11"]
  },
  {
    id: "basel",
    name: "د. باسل الزريعي",
    days: ["2027-01-11", "2027-01-12"]
  },
  {
    id: "shams",
    name: "د. شمس أبو جبارة",
    days: ["2027-01-10", "2027-01-12"]
  }
];

// أسماء أيام الأسبوع وأشهر السنة عشان نعرض التاريخ بالعربي
const WEEKDAYS = [
  "الأحد", "الاثنين", "الثلاثاء", "الأربعاء",
  "الخميس", "الجمعة", "السبت"
];

const MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل",
  "مايو", "يونيو", "يوليو", "أغسطس",
  "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];


/* =====================================================
   2) حالة البرنامج والدوال المساعدة
   هون بتابع اختيارات الطالب والصفحة اللي وصلها
   ===================================================== */

// هذا الكائن بحفظ اختيارات الطالب خلال عملية الحجز
const state = {
  step: 1,             // الصفحة الحالية
  maxStep: 1,          // أبعد صفحة مسموح للطالب يوصلها
  courseId: null,      // المساق المختار
  lecturerId: null,    // المحاضر المختار
  date: null,          // اليوم المختار
  slot: null,          // الفترة المختارة
  lastBooking: null    // آخر حجز عشان أعرضه بصفحة النجاح
};

// اختصار بدل ما أكتب document.getElementById كل مرة
function $(id) {
  return document.getElementById(id);
}

// هاي الدالة بتنشئ عنصر HTML جديد وبضيفله الصنف والنص إذا موجودين
function createEl(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

// البحث عن مساق باستخدام رقمه التعريفي
function getCourse(id) {
  return courses.find((course) => course.id === id);
}

// البحث عن محاضر باستخدام رقمه التعريفي
function getLecturer(id) {
  return lecturers.find((lecturer) => lecturer.id === id);
}

// بجيب المحاضرين المرتبطين بالمساق اللي اختاره الطالب فقط
function getLecturersOfCourse(courseId) {
  const course = getCourse(courseId);

  return lecturers.filter((lecturer) =>
    course.lecturerIds.includes(lecturer.id)
  );
}

// تحويل التاريخ من الشكل الرقمي إلى تاريخ مفهوم بالعربي
function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);

  const weekday = WEEKDAYS[
    new Date(year, month - 1, day).getDay()
  ];

  return weekday + " " + day + " " + MONTHS[month - 1] + " " + year;
}

// بجيب اسم يوم الأسبوع من التاريخ
function getWeekday(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);

  return WEEKDAYS[
    new Date(year, month - 1, day).getDay()
  ];
}


/* =====================================================
   3) الفترات الزمنية والتخزين
   هون بجهز المواعيد وبفحص إذا الفترة محجوزة
   وبحفظ الحجوزات بالمتصفح باستخدام LocalStorage
   ===================================================== */

// هذا الاسم اللي بستخدمه عشان أخزن الحجوزات بالمتصفح
const STORAGE_KEY = "discussionBookings";

// مصفوفة رح أحط فيها كل الحجوزات
let bookings = [];

// تحويل الوقت من ساعات ودقائق إلى دقائق
// مثال: 08:20 بتصير 500 دقيقة
function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

// تحويل الدقائق إلى وقت مفهوم
// مثال: 500 دقيقة بترجع 08:20
function toTime(totalMinutes) {
  const hours = String(
    Math.floor(totalMinutes / 60)
  ).padStart(2, "0");

  const minutes = String(
    totalMinutes % 60
  ).padStart(2, "0");

  return hours + ":" + minutes;
}

// بفحص إذا الفترة بتتداخل مع وقت الاستراحة
function isBreak(startMinutes, endMinutes) {
  return (
    startMinutes < toMinutes(settings.breakEnd) &&
    endMinutes > toMinutes(settings.breakStart)
  );
}

// توليد المواعيد بشكل تلقائي حسب إعدادات الدوام
function generateSlots() {
  const slots = [];

  const step = settings.slotMinutes;
  const workStart = toMinutes(settings.workStart);
  const workEnd = toMinutes(settings.workEnd);

  // بضل أضيف فترات لحد ما أوصل لنهاية الدوام
  for (
    let start = workStart;
    start + step <= workEnd;
    start += step
  ) {

    // إذا الفترة بتتداخل مع الاستراحة بتجاوزها
    if (isBreak(start, start + step)) {
      continue;
    }

    // إضافة الفترة للمصفوفة
    slots.push({
      start: toTime(start),
      end: toTime(start + step)
    });
  }

  return slots;
}

// بفحص إذا الفترة محجوزة لنفس المحاضر بنفس اليوم
function isBooked(lecturerId, date, start) {
  return bookings.some((booking) =>
    booking.lecturerId === lecturerId &&
    booking.date === date &&
    booking.start === start
  );
}

// حساب عدد الفترات المتاحة في يوم معين
function getAvailableCount(lecturerId, date) {
  return generateSlots().filter((slot) =>
    !isBooked(lecturerId, date, slot.start)
  ).length;
}

// إنشاء حجوزات تجريبية عشان تظهر بعض الفترات محجوزة عند الاختبار
function createDemoBookings() {
  const now = new Date().toISOString();

  return [
    {
      id: "demo-1",
      courseId: "MIS231",
      lecturerId: "osama",
      date: "2027-01-10",
      start: "08:00",
      end: "08:20",
      studentName: "طالب تجريبي",
      studentId: "20260002",
      email: "demo1@example.com",
      projectTitle: "مشروع تجريبي أول",
      createdAt: now
    },
    {
      id: "demo-2",
      courseId: "MIS231",
      lecturerId: "osama",
      date: "2027-01-10",
      start: "09:20",
      end: "09:40",
      studentName: "طالبة تجريبية",
      studentId: "20260003",
      email: "demo2@example.com",
      projectTitle: "مشروع تجريبي ثان",
      createdAt: now
    }
  ];
}

// حفظ الحجوزات بالمتصفح بعد تحويلها إلى نص JSON
function saveBookings() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(bookings)
    );

    return true;

  } catch (error) {
    return false;
  }
}

// تحميل الحجوزات الموجودة بالمتصفح
function loadBookings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    // إذا أول مرة بنفتح الموقع بنضيف حجوزات تجريبية
    if (saved === null) {
      bookings = createDemoBookings();
      saveBookings();
      return;
    }

    // تحويل البيانات من JSON إلى مصفوفة JavaScript
    const parsed = JSON.parse(saved);

    bookings = Array.isArray(parsed) ? parsed : [];

  } catch (error) {
    // إذا البيانات تالفة أو التخزين مش متاح بنبدأ بمصفوفة فارغة
    bookings = [];
  }
}


/* =====================================================
   4) عرض البيانات على صفحات الموقع
   هون بستخدم DOM عشان أعرض المساقات والمحاضرين والمواعيد
   ===================================================== */

// عرض بطاقات المساقات بالصفحة الأولى
function renderCourses() {
  const list = $("courses-list");

  // تفريغ المحتوى القديم قبل العرض
  list.textContent = "";

  courses.forEach((course) => {

    // جلب أسماء المحاضرين المرتبطين بالمساق
    const lecturerNames = getLecturersOfCourse(course.id)
      .map((lecturer) => lecturer.name)
      .join("، ");

    // إنشاء بطاقة المساق
    const card = createEl("article", "card");

    card.appendChild(
      createEl("span", "card-tag", course.code)
    );

    card.appendChild(
      createEl("h3", "card-title", course.name)
    );

    card.appendChild(
      createEl("p", "card-meta", lecturerNames)
    );

    // إنشاء زر اختيار المساق
    const button = createEl(
      "button",
      "btn-card",
      "اختيار المساق"
    );

    button.type = "button";

    // عند الضغط بنحفظ المساق المختار
    button.addEventListener("click", () => {
      selectCourse(course.id);
    });

    card.appendChild(button);
    list.appendChild(card);
  });
}

// عرض المحاضرين المرتبطين بالمساق المختار
function renderLecturers() {
  const course = getCourse(state.courseId);

  $("lecturer-subtitle").textContent =
    "المساق: " + course.name;

  const list = $("lecturers-list");
  list.textContent = "";

  getLecturersOfCourse(course.id).forEach((lecturer) => {

    const card = createEl("article", "card");

    card.appendChild(
      createEl("span", "card-tag", "محاضر")
    );

    card.appendChild(
      createEl("h3", "card-title", lecturer.name)
    );

    card.appendChild(
      createEl(
        "p",
        "card-meta",
        "عدد أيام المناقشة: " + lecturer.days.length
      )
    );

    const button = createEl(
      "button",
      "btn-card",
      "اختيار المحاضر"
    );

    button.type = "button";

    button.addEventListener("click", () => {
      selectLecturer(lecturer.id);
    });

    card.appendChild(button);
    list.appendChild(card);
  });
}

// عرض الأيام المتاحة للمحاضر المختار
function renderDays() {
  const course = getCourse(state.courseId);
  const lecturer = getLecturer(state.lecturerId);

  $("day-subtitle").textContent =
    course.name + "، " + lecturer.name;

  const list = $("days-list");
  list.textContent = "";

  lecturer.days.forEach((date) => {

    // البطاقة نفسها عبارة عن زر قابل للضغط
    const card = createEl("button", "card day-card");

    card.type = "button";

    card.appendChild(
      createEl("span", "card-title", date)
    );

    card.appendChild(
      createEl("span", "day-name", getWeekday(date))
    );

    card.appendChild(
      createEl(
        "span",
        "day-count",
        getAvailableCount(lecturer.id, date) + " فترة متاحة"
      )
    );

    card.addEventListener("click", () => {
      selectDay(date);
    });

    list.appendChild(card);
  });
}

// إنشاء زر لكل فترة زمنية حسب حالتها
function createSlotButton(slot) {

  // فحص إذا الفترة محجوزة أو مختارة
  const booked = isBooked(
    state.lecturerId,
    state.date,
    slot.start
  );

  const selected =
    state.slot !== null &&
    state.slot.start === slot.start;

  let stateClass = "available";
  let stateText = "متاح";

  if (booked) {
    stateClass = "booked";
    stateText = "محجوز";

  } else if (selected) {
    stateClass = "selected";
    stateText = "مختار";
  }

  const button = createEl(
    "button",
    "slot " + stateClass
  );

  button.type = "button";

  button.appendChild(
    createEl(
      "span",
      "slot-time",
      slot.start + " - " + slot.end
    )
  );

  button.appendChild(
    createEl("span", "slot-state", stateText)
  );

  // إذا محجوز بعطله، وإذا متاح بخليه قابل للاختيار
  if (booked) {
    button.disabled = true;

  } else {
    button.setAttribute(
      "aria-pressed",
      String(selected)
    );

    button.addEventListener("click", () => {
      selectSlot(slot);
    });
  }

  return button;
}

// إنشاء شريط الاستراحة اللي بظهر بين المواعيد
function createBreakBar() {
  return createEl(
    "div",
    "slot-break",
    "استراحة من " +
    settings.breakStart +
    " إلى " +
    settings.breakEnd
  );
}

// عرض كل المواعيد مع وضع الاستراحة بمكانها الصحيح
function renderSlots() {
  $("slots-note").textContent =
    settings.slotMinutes + " دقيقة لكل فترة";

  const grid = $("slots-grid");

  // مسح الفترات القديمة قبل عرض الفترات الجديدة
  grid.textContent = "";

  const breakStart = toMinutes(settings.breakStart);
  const breakEnd = toMinutes(settings.breakEnd);

  // فحص إذا الاستراحة موجودة ضمن ساعات الدوام
  const hasBreak =
    breakStart < toMinutes(settings.workEnd) &&
    breakEnd > toMinutes(settings.workStart);

  let breakShown = !hasBreak;

  generateSlots().forEach((slot) => {

    // عرض شريط الاستراحة قبل أول فترة بعد الاستراحة
    if (
      !breakShown &&
      toMinutes(slot.start) >= breakEnd
    ) {
      grid.appendChild(createBreakBar());
      breakShown = true;
    }

    grid.appendChild(createSlotButton(slot));
  });

  // إذا ما ظهر الشريط خلال عرض الفترات بنضيفه بالنهاية
  if (!breakShown) {
    grid.appendChild(createBreakBar());
  }
}

// تجهيز صفحة اختيار الموعد
function renderSlotStep() {
  const course = getCourse(state.courseId);
  const lecturer = getLecturer(state.lecturerId);

  $("slot-subtitle").textContent =
    course.name +
    "، " +
    lecturer.name +
    "، " +
    formatDate(state.date);

  renderSlots();
}

// عرض ملخص الاختيارات داخل صندوق معين
function renderSummary(containerId, rows) {
  const box = $(containerId);

  box.textContent = "";

  rows.forEach(([label, value, isLtr]) => {

    const row = createEl("p", "summary-row");

    row.appendChild(
      createEl("strong", "", label + ":")
    );

    row.appendChild(
      createEl("span", isLtr ? "ltr" : "", value)
    );

    box.appendChild(row);
  });
}

// عرض ملخص الحجز قبل ما الطالب يؤكد البيانات
function renderStudentStep() {
  const course = getCourse(state.courseId);
  const lecturer = getLecturer(state.lecturerId);

  renderSummary("booking-summary", [
    ["المساق", course.name],
    ["المحاضر", lecturer.name],
    ["اليوم", formatDate(state.date)],
    ["الوقت", state.slot.start + " - " + state.slot.end, true],
    ["مدة المناقشة", settings.slotMinutes + " دقيقة"]
  ]);
}

// عرض تفاصيل الحجز بعد نجاح العملية
function renderSuccessStep() {
  const booking = state.lastBooking;

  if (booking === null) {
    return;
  }

  renderSummary("success-summary", [
    ["الاسم", booking.studentName],
    ["الرقم الجامعي", booking.studentId, true],
    ["البريد الإلكتروني", booking.email, true],
    ["المساق", getCourse(booking.courseId).name],
    ["المحاضر", getLecturer(booking.lecturerId).name],
    ["عنوان المشروع", booking.projectTitle],
    ["التاريخ", formatDate(booking.date)],
    ["الوقت", booking.start + " - " + booking.end, true]
  ]);
}

// تحديث شريط المراحل حسب الصفحة اللي وصلها الطالب
function renderStepper() {
  const finished = state.step === 6;

  document.querySelectorAll(".step-tab").forEach((tab) => {

    const stepNumber = Number(tab.dataset.step);
    const isActive = stepNumber === state.step;

    tab.classList.toggle("active", isActive);

    tab.classList.toggle(
      "done",
      finished || (!isActive && stepNumber <= state.maxStep)
    );

    // تعطيل الصفحات اللي الطالب لسه ما وصلها
    tab.disabled = finished || stepNumber > state.maxStep;

    if (isActive) {
      tab.setAttribute("aria-current", "step");
    } else {
      tab.removeAttribute("aria-current");
    }
  });
}


/* =====================================================
   5) التنقل بين الصفحات
   هون بتحكم بالصفحات وباختيارات الطالب
   ===================================================== */

// كل رقم صفحة مربوط بمعرف القسم الموجود في HTML
const stepSections = {
  1: "step-course",
  2: "step-lecturer",
  3: "step-day",
  4: "step-slot",
  5: "step-student",
  6: "step-success"
};

// كل صفحة إلها دالة خاصة فيها عشان تعرض محتواها
const stepRenderers = {
  1: renderCourses,
  2: renderLecturers,
  3: renderDays,
  4: renderSlotStep,
  5: renderStudentStep,
  6: renderSuccessStep
};

// الانتقال لصفحة معينة إذا كانت متاحة للطالب
function goToStep(stepNumber) {

  // منع الوصول لصفحة الطالب لسه ما وصلها
  if (stepNumber > state.maxStep) {
    return;
  }

  state.step = stepNumber;

  // إظهار الصفحة المطلوبة وإخفاء باقي الصفحات
  Object.keys(stepSections).forEach((key) => {

    $(stepSections[key]).hidden =
      Number(key) !== stepNumber;

  });

  // تشغيل دالة عرض الصفحة المختارة
  stepRenderers[stepNumber]();

  // تحديث شريط المراحل
  renderStepper();

  // إرجاع الصفحة لأعلى عند التنقل
  window.scrollTo(0, 0);
}

// الرجوع للصفحة السابقة
function goBack() {
  goToStep(state.step - 1);
}

// عند اختيار مساق بحفظه وبمسح الاختيارات اللي بعده
function selectCourse(courseId) {
  state.courseId = courseId;
  state.lecturerId = null;
  state.date = null;
  state.slot = null;

  state.maxStep = 2;

  goToStep(2);
}

// عند اختيار محاضر بحفظه وبمسح اليوم والموعد السابق
function selectLecturer(lecturerId) {
  state.lecturerId = lecturerId;
  state.date = null;
  state.slot = null;

  state.maxStep = 3;

  goToStep(3);
}

// عند اختيار اليوم بحفظه وبمسح الفترة القديمة والنموذج
function selectDay(date) {
  state.date = date;
  state.slot = null;

  state.maxStep = 4;

  resetForm();

  goToStep(4);
}

// عند اختيار فترة متاحة بننتقل لصفحة بيانات الطالب
function selectSlot(slot) {
  state.slot = slot;

  state.maxStep = 5;

  goToStep(5);
}

// لما الطالب يختار حجز موعد آخر بنرجعه من البداية
function startNewBooking() {
  state.courseId = null;
  state.lecturerId = null;
  state.date = null;
  state.slot = null;
  state.lastBooking = null;

  state.maxStep = 1;

  resetForm();

  goToStep(1);
}


/* =====================================================
   6) التحقق من بيانات الطالب
   هون بتأكد إن كل البيانات مكتوبة بالشكل الصحيح
   ===================================================== */

// أنماط التحقق من الاسم والبريد الإلكتروني
// الاسم بقبل الحروف العربية والإنجليزية والمسافات
const NAME_PATTERN = /^[\u0621-\u064A\u064B-\u0652a-zA-Z\s]+$/;

// البريد لازم يحتوي على نص ثم @ ثم نطاق فيه نقطة
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// التحقق من الاسم الكامل
function validateName(value) {
  const name = value.trim();

  if (name === "") {
    return "الاسم الكامل إلزامي.";
  }

  if (name.length < 3 || name.length > 100) {
    return "يجب أن يتراوح طول الاسم بين 3 و100 حرف.";
  }

  if (!NAME_PATTERN.test(name)) {
    return "الاسم يقبل الحروف العربية والإنجليزية والمسافات فقط، دون أرقام.";
  }

  return "";
}

// التحقق من الرقم الجامعي
function validateStudentId(value) {

  if (value === "") {
    return "الرقم الجامعي إلزامي.";
  }

  // بننشئ نمط حسب عدد الأرقام الموجود بالإعدادات
  const pattern = new RegExp(
    "^\\d{" + settings.studentIdLength + "}$"
  );

  if (!pattern.test(value)) {
    return "يجب أن يتكون الرقم الجامعي من " +
      settings.studentIdLength +
      " أرقام فقط، دون حروف أو مسافات.";
  }

  return "";
}

// التحقق من البريد الإلكتروني
function validateEmail(value) {
  const email = value.trim();

  if (email === "") {
    return "البريد الإلكتروني إلزامي.";
  }

  if (email.length > 100) {
    return "البريد الإلكتروني يجب ألا يزيد على 100 حرف.";
  }

  if (!EMAIL_PATTERN.test(email)) {
    return "أدخل بريدًا إلكترونيًا صحيحًا مثل student@example.com";
  }

  return "";
}

// التحقق من عنوان المشروع
function validateProject(value) {
  const title = value.trim();

  if (title === "") {
    return "عنوان المشروع إلزامي.";
  }

  if (title.length < 5 || title.length > 100) {
    return "يجب أن يتراوح طول عنوان المشروع بين 5 و100 حرف.";
  }

  return "";
}

// ربط كل حقل بدالة التحقق الخاصة فيه
const validators = {
  studentName: validateName,
  studentId: validateStudentId,
  email: validateEmail,
  projectTitle: validateProject
};

// عرض رسالة الخطأ أو إخفاؤها حسب نتيجة التحقق
function showFieldError(fieldId, message) {
  $("error-" + fieldId).textContent = message;

  $(fieldId).classList.toggle(
    "invalid",
    message !== ""
  );

  $(fieldId).setAttribute(
    "aria-invalid",
    String(message !== "")
  );
}

// التحقق من حقل واحد
function validateField(fieldId) {
  const message = validators[fieldId](
    $(fieldId).value
  );

  showFieldError(fieldId, message);

  return message === "";
}

// التحقق من جميع حقول النموذج قبل الحجز
function validateForm() {
  let firstInvalid = null;

  Object.keys(validators).forEach((fieldId) => {

    // بحفظ أول حقل فيه خطأ عشان أرجع المستخدم إله
    if (!validateField(fieldId) && firstInvalid === null) {
      firstInvalid = fieldId;
    }

  });

  // نقل المؤشر لأول حقل غير صحيح
  if (firstInvalid !== null) {
    $(firstInvalid).focus();
  }

  return firstInvalid === null;
}

// مسح بيانات النموذج ورسائل الأخطاء
function resetForm() {
  $("booking-form").reset();

  Object.keys(validators).forEach((fieldId) => {
    showFieldError(fieldId, "");
  });
}

// ضبط طول ونمط الرقم الجامعي حسب الإعدادات
function applyStudentIdSettings() {
  const input = $("studentId");

  input.minLength = settings.studentIdLength;
  input.maxLength = settings.studentIdLength;

  input.pattern =
    "[0-9]{" + settings.studentIdLength + "}";
}


/* =====================================================
   7) تأكيد الحجز والرسائل
   هون بتنفذ عملية الحجز وبتحفظ بيانات الطالب
   ===================================================== */

// متغير بحفظ مؤقت الرسالة المنبثقة
let toastTimer = null;

// إظهار رسالة نجاح أو خطأ للمستخدم
function showToast(message, type) {
  const toast = $("toast");

  toast.textContent = message;
  toast.className = "toast " + type;
  toast.hidden = false;

  // إلغاء المؤقت القديم إذا كان موجود
  clearTimeout(toastTimer);

  // إخفاء الرسالة بعد 4.5 ثانية
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 4500);
}

// إنشاء رقم مميز لكل حجز
function generateBookingId() {
  return (
    "b-" +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 6)
  );
}

// تنفيذ الحجز لما الطالب يضغط على زر تأكيد الحجز
function confirmBooking(event) {

  // منع النموذج من إعادة تحميل الصفحة
  event.preventDefault();

  // أول إشي بتأكد إن الطالب اختار كل المراحل المطلوبة
  if (
    !state.courseId ||
    !state.lecturerId ||
    !state.date ||
    !state.slot
  ) {
    showToast(
      "اختر المساق والمحاضر واليوم والفترة أولًا.",
      "error"
    );

    return;
  }

  // التأكد من صحة كل بيانات الطالب
  if (!validateForm()) {
    showToast(
      "يرجى تصحيح الحقول المحددة قبل تأكيد الحجز.",
      "error"
    );

    return;
  }

  // تحديث الحجوزات قبل الفحص عشان نقرأ أحدث بيانات محفوظة
  loadBookings();

  // التأكد إن الفترة لسه مش محجوزة لنفس المحاضر واليوم
  if (
    isBooked(
      state.lecturerId,
      state.date,
      state.slot.start
    )
  ) {
    showToast(
      "عذرًا، هذه الفترة محجوزة بالفعل. اختر فترة أخرى.",
      "error"
    );

    state.slot = null;
    state.maxStep = 4;

    // نرجع الطالب لصفحة المواعيد
    goToStep(4);

    return;
  }

  // إنشاء كائن جديد فيه كل تفاصيل الحجز
  const booking = {
    id: generateBookingId(),

    courseId: state.courseId,
    lecturerId: state.lecturerId,

    date: state.date,
    start: state.slot.start,
    end: state.slot.end,

    studentName: $("studentName").value.trim(),
    studentId: $("studentId").value,
    email: $("email").value.trim(),
    projectTitle: $("projectTitle").value.trim(),

    createdAt: new Date().toISOString()
  };

  // إضافة الحجز الجديد لمصفوفة الحجوزات
  bookings.push(booking);

  // محاولة حفظ الحجوزات بالمتصفح
  if (!saveBookings()) {

    // إذا فشل الحفظ بنحذف الحجز من المصفوفة
    bookings.pop();

    showToast(
      "تعذّر حفظ الحجز في المتصفح. تحقق من إعدادات التخزين.",
      "error"
    );

    return;
  }

  // إذا وصلنا لهون معناها الحجز انحفظ بنجاح
  state.lastBooking = booking;

  // تفريغ الفترة والنموذج بعد نجاح الحجز
  state.slot = null;
  resetForm();

  // السماح بعرض صفحة النجاح
  state.maxStep = 6;

  // الانتقال لصفحة نجاح الحجز
  goToStep(6);
}


/* =====================================================
   8) ربط الأحداث وتشغيل الموقع
   هون بربط الأزرار والنموذج بالدوال
   وبشغل البرنامج بعد تحميل صفحة HTML
   ===================================================== */

// ربط أزرار التنقل والأزرار الموجودة بالموقع
function bindEvents() {

  // ربط أزرار المراحل الموجودة بأعلى الصفحة
  document.querySelectorAll(".step-tab").forEach((tab) => {

    tab.addEventListener("click", () => {
      goToStep(Number(tab.dataset.step));
    });

  });

  // ربط أزرار الرجوع بالصفحات السابقة
  [
    "back-to-courses",
    "back-to-lecturers",
    "back-to-days",
    "back-to-slots"
  ].forEach((id) => {

    $(id).addEventListener("click", goBack);

  });

  // ربط زر حجز موعد جديد
  $("new-booking-btn").addEventListener(
    "click",
    startNewBooking
  );
}

// ربط أحداث نموذج بيانات الطالب
function bindFormEvents() {

  // لما الطالب يضغط تأكيد بنفذ دالة الحجز
  $("booking-form").addEventListener(
    "submit",
    confirmBooking
  );

  Object.keys(validators).forEach((fieldId) => {

    const input = $(fieldId);

    // لما الطالب يطلع من الحقل بفحص البيانات
    input.addEventListener("blur", () => {
      validateField(fieldId);
    });

    // أثناء الكتابة بحدث رسالة الخطأ إذا كانت ظاهرة
    input.addEventListener("input", () => {

      if (input.classList.contains("invalid")) {
        validateField(fieldId);
      }

    });

  });
}

// هاي الدالة بتجهز كل إشي قبل ما الموقع يبدأ
function init() {

  // تحميل الحجوزات المحفوظة
  loadBookings();

  // ضبط الرقم الجامعي حسب الإعدادات
  applyStudentIdSettings();

  // ربط أحداث الأزرار
  bindEvents();

  // ربط أحداث النموذج
  bindFormEvents();

  // عرض أول صفحة عند فتح الموقع
  goToStep(1);
}

// تشغيل البرنامج بعد ما يكتمل تحميل HTML
document.addEventListener("DOMContentLoaded", init);
