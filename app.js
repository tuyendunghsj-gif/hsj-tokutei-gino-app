// ================= HỆ THỐNG BẢO VỆ BẢN QUYỀN & MÃ ĐĂNG NHẬP =================
const DANH_SACH_MA_HOC_VIEN = [
    "HSJ2026",          // Mã dùng chung cho khóa học
    "WOOD888",          // Mã dự phòng
    "HV01_TRANG",       // Học viên 1
    "HV02_TRANG",       // Học viên 2
    "HV03_TRANG",       // Học viên 3
    "HV04_TRANG",       // Học viên 4
    "HV05_TRANG",       // Học viên 5
    "HV06_TRANG",       // Học viên 6
    "HV07_TRANG"        // Học viên 7
];

function kichHoatChongCopy() {
    document.addEventListener('contextmenu', event => event.preventDefault());
    document.addEventListener('keydown', event => {
        if (event.ctrlKey && ['c', 'C', 'u', 'U', 's', 'S'].includes(event.key)) {
            event.preventDefault();
        }
    });
}

function moKhoaUngDung(phatLoiChao = true) {
    const splashScreen = document.getElementById('splash-screen');
    if (splashScreen) {
        splashScreen.style.opacity = '0';
        setTimeout(() => {
            splashScreen.style.display = 'none';
        }, 500);
    }
    if (phatLoiChao && typeof phatAmThanhChao === 'function') {
        setTimeout(() => phatAmThanhChao(), 400);
    }
}

function kiemTraMaDangNhap() {
    const inputEl = document.getElementById('access-code-input');
    const errorEl = document.getElementById('login-error-msg');
    if (!inputEl) return;

    const maNhapVao = inputEl.value.trim();

    if (DANH_SACH_MA_HOC_VIEN.includes(maNhapVao)) {
        sessionStorage.setItem('hsj_wood_authenticated', 'true');
        if (errorEl) errorEl.classList.add('hidden');
        inputEl.classList.remove('border-red-500');
        moKhoaUngDung(true);
    } else {
        if (errorEl) errorEl.classList.remove('hidden');
        inputEl.classList.add('border-red-500');
        inputEl.value = '';
        inputEl.focus();
    }
}

// ================= HỆ THỐNG KẾT NỐI TOÀN DIỆN - HSJ WOOD APP =================
const danhSachFileJson = [
    "CauHoi_1860.json",
    "TuVung.json",
    "NhanDangHinhAnh.json",
    "BaiTapTinhToan.json",
    "GhepNoi_Precut.json",
    "GhepNoi_Chip.json",
    "GhepNoi_Flooring.json",
    "GhepNoi_Tsukita.json",
    "GhepNoi_GoubanLVL.json",
    "GhepNoi_Shuuseizai.json",
    "GhepNoi_Seizai.json"
];

let tatCaDuLieuKho = [];
let tatCaCauHoi1860 = [];
let tatCaTuVungKho = [];
let questions = [];
let currentIndex = 0;
let currentPracticePage = 1;
const SO_CAU_MOI_TRANG = 30;
let score = 0;

// Biến dành riêng cho chế độ Thi Thử (Tab 3)
let examQuestions = [];
let examCurrentIndex = 0;
let examUserAnswers = {};
let examTimer = null;
let examTimeRemaining = 3600; // 60 phút = 3600 giây
let currentExamLabel = "Bộ đề thi thử";

// Biến dành riêng cho Game Ghi Nhớ Lật Nhanh (Tab 8 - game2)
let game2Queue = [];           // Hàng đợi thẻ cần học/ôn (lặp lại ngắt quãng khi bấm Chưa nhớ)
let game2TotalTarget = 20;     // Số lượng từ mỗi lượt (15, 20, 30, 50)
let game2PageFilter = 'ALL';
let game2IsFlipped = false;
let game2AutoSpeak = true;
let game2KnownCount = 0;
let game2ReviewCount = 0;
let game2HardWordKeys = new Set(); // Lưu các từ đã bấm Chưa nhớ để ôn dồn

let duLieuQuyTrinhKho = {
    precut: [],
    chip: [],
    flooring: [],
    tsukita: [],
    goubanLVL: [],
    shuuseizai: [],
    seizai: []
};

// Phím tắt thao tác siêu nhanh khi đang ở tab Game Ghi Nhớ (Space: Lật, 1/←: Chưa nhớ, 2/→: Đã nhớ)
document.addEventListener('keydown', event => {
    const game2Tab = timTabGame2();
    const isGame2Visible = game2Tab && !game2Tab.classList.contains('hidden');
    if (!isGame2Visible || game2Queue.length === 0) return;

    const tag = (event.target && event.target.tagName) ? event.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

    if (event.code === 'Space') {
        event.preventDefault();
        latTheNhanhGame2();
    } else if (game2IsFlipped && (event.key === '1' || event.key === 'ArrowLeft')) {
        event.preventDefault();
        danhGiaTuGame2(false);
    } else if (game2IsFlipped && (event.key === '2' || event.key === 'ArrowRight')) {
        event.preventDefault();
        danhGiaTuGame2(true);
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    kichHoatChongCopy();
    if (sessionStorage.getItem('hsj_wood_authenticated') === 'true') {
        moKhoaUngDung(false);
    }

    console.log("🚀 Đang khởi động hệ thống nạp dữ liệu HSJ Wood...");
    await taiTatCaDuLieu();
    await taiRiengTatCaFileQuyTrinh();
});

function enterApp() {
    if (sessionStorage.getItem('hsj_wood_authenticated') === 'true') {
        moKhoaUngDung(false);
    } else {
        const inputEl = document.getElementById('access-code-input');
        if (inputEl) inputEl.focus();
    }
}

function timTabGame2() {
    let tab = document.getElementById('tab-game2') ||
              document.getElementById('game2') ||
              document.getElementById('tab-8') ||
              document.getElementById('tab-memory') ||
              document.getElementById('tab-ghi-nho');
    if (!tab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabs.length >= 9) tab = tabs[8];
        else if (tabs.length >= 8) tab = tabs[7];
    }
    return tab;
}

function switchTab(rawTabId, btnEl = null) {
    let tabId = String(rawTabId || '').toLowerCase().replace('tab-', '');
    console.log("📌 Đang chuyển sang tab:", tabId);

    // Dừng đồng hồ thi thử nếu chuyển sang tab khác
    if (!tabId.includes('3') && !tabId.includes('exam')) {
        if (examTimer) clearInterval(examTimer);
    }

    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.add('hidden'));
    
    let activeTab = null;
    if (tabId.includes('8') || tabId.includes('game2') || tabId.includes('memory') || tabId.includes('ghi-nho')) {
        activeTab = timTabGame2();
    } else {
        activeTab = document.getElementById('tab-' + tabId) || 
                    document.getElementById(tabId) || 
                    document.getElementById('tab-quy-trinh') || 
                    document.getElementById('tab-workflow') || 
                    document.getElementById('tab-6') ||
                    document.getElementById('process');
    }

    if (!activeTab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabId.includes('1') || tabId.includes('vocab')) activeTab = tabs[0];
        else if (tabId.includes('2') || tabId.includes('practice')) activeTab = tabs[1];
        else if (tabId.includes('3') || tabId.includes('exam')) activeTab = tabs[2];
        else if (tabId.includes('4') || tabId.includes('calc') || tabId.includes('tinh')) activeTab = tabs[3];
        else if (tabId.includes('5') || tabId.includes('safety') || tabId.includes('an-toan')) activeTab = tabs[4];
        else if (tabId.includes('8') || tabId.includes('game2')) activeTab = tabs[7] || tabs[8];
        else activeTab = tabs[5] || tabs[6] || tabs[tabs.length - 1];
    }
                    
    if (activeTab) {
        activeTab.classList.remove('hidden');
        console.log("✅ Đã kích hoạt hiển thị tab thành công.");
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('bg-blue-50', 'text-blue-800', 'font-bold');
        btn.classList.add('text-slate-600');
    });

    const clickedBtn = btnEl || (typeof window.event !== 'undefined' && window.event ? window.event.currentTarget : null);
    if (clickedBtn) {
        clickedBtn.classList.remove('text-slate-600');
        clickedBtn.classList.add('bg-blue-50', 'text-blue-800', 'font-bold');
    }

    if (tabId.includes('1') || tabId.includes('vocab')) {
        let danhSachTuVung = tatCaTuVungKho.length > 0 ? tatCaTuVungKho : tatCaDuLieuKho.filter(item => item.TuVungJP || item.ID_TuVung);
        if (danhSachTuVung.length > 0) hienThiDanhSachTuVung(danhSachTuVung);
        else taiRiengFileVocab();
    } else if (tabId.includes('3') || tabId.includes('exam')) {
        hienThiManHinhChuanBiThiThu();
    } else if (tabId.includes('4') || tabId.includes('calc') || tabId.includes('tinh')) {
        taiRiengFileTinhToan();
    } else if (tabId.includes('5') || tabId.includes('safety') || tabId.includes('an-toan')) {
        taiRiengFileAnToan();
    } else if (tabId.includes('6') || tabId.includes('process') || tabId.includes('workflow') || tabId.includes('quy') || tabId.includes('trinh')) {
        hienThiGiaoDienQuyTrinh('precut');
    } else if (tabId.includes('2') || tabId.includes('practice')) {
        hienThiManHinhChonTrangLuyenTap();
    } else if (tabId.includes('8') || tabId.includes('game2') || tabId.includes('memory') || tabId.includes('ghi-nho')) {
        khoiTaoGameGhiNho();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function taiTatCaDuLieu() {
    let tongHop = [];
    for (let tenFile of danhSachFileJson) {
        try {
            let response = await fetch(`./${tenFile}`);
            if (response.ok) {
                let data = await response.json();
                let danhSach = Array.isArray(data) ? data : (data.questions || data.data || Object.values(data)[0] || []);
                if (Array.isArray(danhSach) && danhSach.length > 0) {
                    tongHop = tongHop.concat(danhSach);
                    if (tenFile === "CauHoi_1860.json") {
                        tatCaCauHoi1860 = danhSach;
                    }
                    if (tenFile === "TuVung.json") {
                        tatCaTuVungKho = danhSach.filter(item => item.TuVungJP && item.NghiaVN);
                    }
                }
            }
        } catch (err) {}
    }

    if (tongHop.length > 0) {
        tatCaDuLieuKho = tongHop;
        if (tatCaCauHoi1860.length === 0) {
            tatCaCauHoi1860 = tatCaDuLieuKho.filter(item => (item.NoiDungJP || item.question) && !item.TuVungJP && !item.ID_HinhAnh);
        }
        if (tatCaCauHoi1860.length === 0) {
            tatCaCauHoi1860 = tatCaDuLieuKho;
        }
        if (tatCaTuVungKho.length === 0) {
            tatCaTuVungKho = tatCaDuLieuKho.filter(item => item.TuVungJP && item.NghiaVN);
        }
        hienThiManHinhChonTrangLuyenTap();
    }
}

// ================= MODULE 8: GAME FLASHCARD LẬT NHANH & NHỚ LÂU =================
async function khoiTaoGameGhiNho() {
    let game2Tab = timTabGame2();
    if (!game2Tab) return;

    if (tatCaTuVungKho.length === 0) {
        game2Tab.innerHTML = `<div class="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-600 font-bold">⏳ Đang tải kho từ vựng ngành gỗ...</div>`;
        try {
            let res = await fetch('./TuVung.json');
            if (res.ok) {
                let data = await res.json();
                let arr = Array.isArray(data) ? data : (data.data || Object.values(data)[0] || []);
                tatCaTuVungKho = arr.filter(item => item.TuVungJP && item.NghiaVN);
            }
        } catch (e) {}
    }

    if (tatCaTuVungKho.length === 0) {
        game2Tab.innerHTML = `<div class="bg-white p-8 rounded-xl border border-red-200 text-center text-red-600 font-bold">⚠️ Chưa tìm thấy dữ liệu từ vựng trong file TuVung.json!</div>`;
        return;
    }

    if (game2Queue.length === 0) {
        batDauLuotFlashcardMoi(false);
    } else {
        renderFlashcardNhanh();
    }
}

function taoKeyTuVung(item) {
    return `${item.TuVungJP || ''}__${item.NghiaVN || ''}`;
}

function layKhoTuVungTheoPhamVi() {
    let pool = [...tatCaTuVungKho];
    if (game2PageFilter === 'HARD_ONLY') {
        let hardList = pool.filter(item => game2HardWordKeys.has(taoKeyTuVung(item)));
        if (hardList.length > 0) return hardList;
    } else if (game2PageFilter !== 'ALL') {
        let [minP, maxP] = game2PageFilter.split('-').map(Number);
        let filtered = pool.filter(item => {
            let p = Number(item.TrangSo || 1);
            return p >= minP && p <= maxP;
        });
        if (filtered.length > 0) pool = filtered;
    }
    return pool;
}

function batDauLuotFlashcardMoi(chiOnTuKho = false) {
    if (chiOnTuKho) {
        game2PageFilter = 'HARD_ONLY';
    }

    let pool = layKhoTuVungTheoPhamVi();
    let soLuongLay = chiOnTuKho ? pool.length : Math.min(game2TotalTarget, pool.length);
    let selected = [...pool].sort(() => Math.random() - 0.5).slice(0, soLuongLay);

    game2Queue = selected.map(item => {
        let parsed = parseTuVungJP(item.TuVungJP || "");
        return {
            key: taoKeyTuVung(item),
            jpDisplay: parsed.display,
            furigana: item.Furigana || "",
            speechText: parsed.speech || item.TuVungJP || "",
            vnText: item.NghiaVN || "",
            pageNo: item.TrangSo || 1,
            seenCount: 0
        };
    });

    game2IsFlipped = false;
    game2KnownCount = 0;
    game2ReviewCount = 0;
    renderFlashcardNhanh();
}

function doiSoLuongTuGame2(val) {
    game2TotalTarget = Number(val);
    if (game2PageFilter === 'HARD_ONLY') game2PageFilter = 'ALL';
    batDauLuotFlashcardMoi(false);
}

function doiPhamViGame2(val) {
    game2PageFilter = val;
    batDauLuotFlashcardMoi(false);
}

function batTatTuDongDocGame2() {
    game2AutoSpeak = !game2AutoSpeak;
    renderFlashcardNhanh();
}

function latTheNhanhGame2() {
    if (game2Queue.length === 0) return;
    game2IsFlipped = !game2IsFlipped;
    let currentCard = game2Queue[0];
    if (game2AutoSpeak && currentCard && currentCard.speechText) {
        phatAmThanh(currentCard.speechText);
    }
    renderFlashcardNhanh();
}

function danhGiaTuGame2(daNho) {
    if (game2Queue.length === 0) return;
    let currentCard = game2Queue.shift();
    currentCard.seenCount = (currentCard.seenCount || 0) + 1;

    if (daNho) {
        game2KnownCount++;
        game2HardWordKeys.delete(currentCard.key);
    } else {
        game2ReviewCount++;
        game2HardWordKeys.add(currentCard.key);
        // Lặp lại ngắt quãng: chèn lại sau 3 thẻ tiếp theo để não ghi nhớ sâu hơn
        let insertPos = Math.min(3, game2Queue.length);
        game2Queue.splice(insertPos, 0, currentCard);
    }

    game2IsFlipped = false;
    renderFlashcardNhanh();
}

function renderFlashcardNhanh() {
    let game2Tab = timTabGame2();
    if (!game2Tab) return;

    let soTuKhoDangLuu = game2HardWordKeys.size;

    if (game2Queue.length === 0) {
        game2Tab.innerHTML = `
            <div class="bg-white p-8 rounded-xl border border-slate-200 shadow-sm text-center space-y-5 max-w-xl mx-auto">
                <div class="text-5xl">⚡</div>
                <h2 class="text-2xl font-bold text-emerald-600">HOÀN THÀNH LƯỢT LẬT NHANH!</h2>
                <p class="text-sm text-slate-700 font-medium">
                    Đã xác nhận nhớ: <strong>${game2KnownCount}</strong> lần • Lượt ôn lại: <strong>${game2ReviewCount}</strong> lần.
                </p>
                <div class="flex flex-wrap justify-center gap-3 pt-2">
                    <button onclick="batDauLuotFlashcardMoi(false)" class="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer">
                        🚀 Làm lượt từ mới ngay
                    </button>
                    ${soTuKhoDangLuu > 0 ? `
                        <button onclick="batDauLuotFlashcardMoi(true)" class="px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer">
                            🔥 Ôn lại ${soTuKhoDangLuu} từ khó
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
        return;
    }

    let card = game2Queue[0];
    let conLai = game2Queue.length;

    let html = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5 max-w-3xl mx-auto">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                <div>
                    <h2 class="text-lg font-bold text-blue-900">⚡ 8. Flashcard Lật Nhanh Ghi Nhớ Từ Vựng</h2>
                    <p class="text-xs text-slate-500">Thao tác nhanh bằng chuột hoặc phím tắt: <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded text-[11px]">Space</kbd> lật thẻ • <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded text-[11px]">1</kbd> chưa nhớ • <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded text-[11px]">2</kbd> đã nhớ</p>
                </div>
                <button onclick="batTatTuDongDocGame2()" class="px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${game2AutoSpeak ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-slate-100 text-slate-500 border-slate-200'}">
                    ${game2AutoSpeak ? '🔊 Tự đọc tiếng Nhật: BẬT' : '🔇 Tự đọc tiếng Nhật: TẮT'}
                </button>
            </div>

            <!-- Thanh cấu hình nhanh -->
            <div class="flex flex-wrap justify-between items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div class="flex flex-wrap items-center gap-2">
                    <select onchange="doiPhamViGame2(this.value)" class="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 cursor-pointer">
                        <option value="ALL" ${game2PageFilter === 'ALL' ? 'selected' : ''}>📚 Tất cả trang (${tatCaTuVungKho.length} từ)</option>
                        <option value="1-15" ${game2PageFilter === '1-15' ? 'selected' : ''}>Trang 1 – 15</option>
                        <option value="16-30" ${game2PageFilter === '16-30' ? 'selected' : ''}>Trang 16 – 30</option>
                        <option value="31-45" ${game2PageFilter === '31-45' ? 'selected' : ''}>Trang 31 – 45</option>
                        <option value="46-62" ${game2PageFilter === '46-62' ? 'selected' : ''}>Trang 46 – 62</option>
                        ${soTuKhoDangLuu > 0 ? `<option value="HARD_ONLY" ${game2PageFilter === 'HARD_ONLY' ? 'selected' : ''}>🔥 Từ hay quên (${soTuKhoDangLuu} từ)</option>` : ''}
                    </select>

                    <select onchange="doiSoLuongTuGame2(this.value)" class="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 cursor-pointer">
                        <option value="15" ${game2TotalTarget === 15 ? 'selected' : ''}>15 từ / lượt</option>
                        <option value="20" ${game2TotalTarget === 20 ? 'selected' : ''}>20 từ / lượt</option>
                        <option value="30" ${game2TotalTarget === 30 ? 'selected' : ''}>30 từ / lượt</option>
                        <option value="50" ${game2TotalTarget === 50 ? 'selected' : ''}>50 từ / lượt</option>
                    </select>
                </div>

                <div class="flex items-center space-x-2">
                    <span class="px-2.5 py-1 bg-blue-100 text-blue-900 rounded-lg font-bold">Còn lại: ${conLai} thẻ</span>
                    <span class="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg font-bold">Đã nhớ: ${game2KnownCount}</span>
                    ${soTuKhoDangLuu > 0 ? `
                        <button onclick="batDauLuotFlashcardMoi(true)" class="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-bold cursor-pointer">
                            🔥 Ôn ${soTuKhoDangLuu} từ khó
                        </button>
                    ` : ''}
                </div>
            </div>

            <!-- Thẻ Flashcard chính -->
            <div onclick="latTheNhanhGame2()" class="min-h-[250px] p-6 rounded-2xl border-2 transition cursor-pointer select-none flex flex-col justify-between ${game2IsFlipped ? 'bg-gradient-to-br from-amber-50 to-orange-50/50 border-orange-400 shadow-md' : 'bg-gradient-to-br from-blue-50 to-slate-50 border-blue-300 hover:border-blue-500 shadow-sm'}">
                <div class="flex justify-between items-center text-xs">
                    <span class="px-2.5 py-1 rounded-full font-bold ${game2IsFlipped ? 'bg-orange-100 text-orange-800' : 'bg-blue-100 text-blue-800'}">
                        ${game2IsFlipped ? '🇻🇳 MẶT SAU — NGHĨA TIẾNG VIỆT' : '🇯🇵 MẶT TRƯỚC — TỪ TIẾNG NHẬT'}
                    </span>
                    <div class="flex items-center space-x-2">
                        ${card.seenCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[11px]">Ôn lại lần ${card.seenCount}</span>` : ''}
                        <span class="text-slate-500 font-semibold">Trang ${card.pageNo}</span>
                    </div>
                </div>

                <div class="text-center my-auto py-4 space-y-2">
                    <div class="text-2xl sm:text-3xl font-extrabold text-blue-950 leading-relaxed">
                        ${card.jpDisplay}
                    </div>
                    ${card.furigana ? `<div class="text-sm text-orange-600 font-semibold">(${card.furigana})</div>` : ''}

                    ${game2IsFlipped ? `
                        <div class="pt-4 mt-3 border-t border-orange-200">
                            <div class="text-xl sm:text-2xl font-bold text-emerald-700">
                                🇻🇳 ${card.vnText}
                            </div>
                        </div>
                    ` : `
                        <div class="pt-3 text-xs text-slate-400 font-medium">
                            👆 Bấm vào thẻ (hoặc nhấn Space) để xem nghĩa tiếng Việt
                        </div>
                    `}
                </div>

                <div class="flex justify-between items-center text-xs text-slate-500" onclick="event.stopPropagation()">
                    <button onclick="phatAmThanh('${card.speechText.replace(/'/g, "\\'")}')" class="px-3 py-1 bg-white hover:bg-blue-100 text-blue-800 border border-slate-200 rounded-lg font-bold cursor-pointer">
                        🔊 Nghe phát âm
                    </button>
                    <span>${game2IsFlipped ? 'Chọn mức nhớ bên dưới để qua thẻ tiếp' : 'Nhớ nhanh nghĩa trước khi lật'}</span>
                </div>
            </div>

            <!-- 2 nút đánh giá thao tác nhanh -->
            ${game2IsFlipped ? `
                <div class="grid grid-cols-2 gap-3 pt-1">
                    <button onclick="danhGiaTuGame2(false)" class="py-3.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-sm shadow-sm transition active:scale-95 cursor-pointer">
                        😅 Chưa nhớ — Lặp lại sớm (Phím 1)
                    </button>
                    <button onclick="danhGiaTuGame2(true)" class="py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm shadow-sm transition active:scale-95 cursor-pointer">
                        ✅ Đã nhớ — Qua từ mới (Phím 2)
                    </button>
                </div>
            ` : `
                <div class="flex justify-center pt-1">
                    <button onclick="latTheNhanhGame2()" class="px-8 py-3 bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-bold text-sm shadow-sm transition active:scale-95 cursor-pointer">
                        🔄 Lật xem nghĩa (Space)
                    </button>
                </div>
            `}
        </div>
    `;

    game2Tab.innerHTML = html;
}

// ================= MODULE 2: LUYỆN TẬP PHÂN CHIA 62 TRANG (30 CÂU / TRANG) =================
function hienThiManHinhChonTrangLuyenTap() {
    let practiceTab = document.getElementById('tab-practice') || document.getElementById('practice') || document.getElementById('tab-2');
    if (!practiceTab) {
        let tabs = document.querySelectorAll('.tab-content');
        practiceTab = tabs[1];
    }
    if (!practiceTab) return;

    let tongSoCau = tatCaCauHoi1860.length;
    let tongSoTrang = Math.max(1, Math.ceil(tongSoCau / SO_CAU_MOI_TRANG));

    let html = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-4">
                <div>
                    <h2 class="text-lg font-bold text-blue-900">✍️ 2. Luyện Tập Theo Trang (練習モード)</h2>
                    <p class="text-xs text-slate-500">Tổng ${tongSoCau} câu được chia rõ thành ${tongSoTrang} trang (${SO_CAU_MOI_TRANG} câu/trang) — Có dịch tiếng Việt & giải thích</p>
                </div>
                <div class="flex items-center space-x-2">
                    <label for="select-practice-page" class="text-xs font-bold text-slate-600">Chuyển nhanh:</label>
                    <select id="select-practice-page" onchange="chonTrangLuyenTap(Number(this.value))" class="px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-bold text-blue-900 cursor-pointer">
    `;

    for (let p = 1; p <= tongSoTrang; p++) {
        let batDau = (p - 1) * SO_CAU_MOI_TRANG + 1;
        let ketThuc = Math.min(p * SO_CAU_MOI_TRANG, tongSoCau);
        html += `<option value="${p}" ${p === currentPracticePage ? 'selected' : ''}>Trang ${p} (Câu ${batDau}–${ketThuc})</option>`;
    }

    html += `
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-[420px] overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
    `;

    for (let p = 1; p <= tongSoTrang; p++) {
        let batDau = (p - 1) * SO_CAU_MOI_TRANG + 1;
        let ketThuc = Math.min(p * SO_CAU_MOI_TRANG, tongSoCau);
        let isCurrent = p === currentPracticePage;
        html += `
            <button onclick="chonTrangLuyenTap(${p})" class="p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${isCurrent ? 'bg-blue-700 text-white border-blue-800 shadow-sm' : 'bg-white hover:bg-blue-50 text-slate-800 border-slate-200 hover:border-blue-300'}">
                <span class="text-sm font-bold">📄 Trang ${p}</span>
                <span class="text-[11px] mt-1 ${isCurrent ? 'text-blue-100' : 'text-slate-500'}">Câu ${batDau} – ${ketThuc}</span>
            </button>
        `;
    }

    html += `
            </div>
        </div>
    `;

    practiceTab.innerHTML = html;
}

function chonTrangLuyenTap(soTrang) {
    let tongSoCau = tatCaCauHoi1860.length;
    let tongSoTrang = Math.max(1, Math.ceil(tongSoCau / SO_CAU_MOI_TRANG));
    if (soTrang < 1) soTrang = 1;
    if (soTrang > tongSoTrang) soTrang = tongSoTrang;

    currentPracticePage = soTrang;
    let startIdx = (soTrang - 1) * SO_CAU_MOI_TRANG;
    let endIdx = Math.min(startIdx + SO_CAU_MOI_TRANG, tongSoCau);

    questions = tatCaCauHoi1860.slice(startIdx, endIdx);
    currentIndex = 0;
    score = 0;

    renderGiaoDienLamBaiLuyenTap();
}

function renderGiaoDienLamBaiLuyenTap() {
    let practiceTab = document.getElementById('tab-practice') || document.getElementById('practice') || document.getElementById('tab-2');
    if (!practiceTab) {
        let tabs = document.querySelectorAll('.tab-content');
        practiceTab = tabs[1];
    }
    if (!practiceTab) return;

    let tongSoCau = tatCaCauHoi1860.length;
    let tongSoTrang = Math.max(1, Math.ceil(tongSoCau / SO_CAU_MOI_TRANG));
    let cauBatDauTrang = (currentPracticePage - 1) * SO_CAU_MOI_TRANG + 1;
    let cauKetThucTrang = Math.min(currentPracticePage * SO_CAU_MOI_TRANG, tongSoCau);

    let html = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b pb-3">
                <div>
                    <h2 class="text-lg font-bold text-blue-900">✍️ Luyện Tập — Trang ${currentPracticePage} / ${tongSoTrang}</h2>
                    <p class="text-xs text-slate-500">Phạm vi: Câu ${cauBatDauTrang} đến Câu ${cauKetThucTrang}</p>
                </div>
                <div class="flex items-center space-x-2 flex-wrap gap-y-1">
                    <button onclick="hienThiManHinhChonTrangLuyenTap()" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold border border-slate-300 cursor-pointer">
                        📑 Danh sách 62 trang
                    </button>
                    <span id="quiz-progress" class="text-xs bg-blue-100 text-blue-800 font-bold px-2.5 py-1.5 rounded-lg">Đang tải...</span>
                </div>
            </div>

            <!-- Thanh chọn nhanh 30 câu trong trang hiện tại -->
            <div class="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
    `;

    questions.forEach((_, idx) => {
        let soThuTuTong = cauBatDauTrang + idx;
        html += `
            <button onclick="nhayDenCauTrongTrang(${idx})" id="practice-pill-${idx}" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${idx === currentIndex ? 'bg-blue-700 text-white border-blue-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50'}">
                ${soThuTuTong}
            </button>
        `;
    });

    html += `
            </div>

            <div id="quiz-box" class="space-y-4 pt-1">
                <p id="question-text" class="font-semibold text-slate-800 text-base">Đang tải câu hỏi...</p>
                <div id="options-container" class="space-y-2"></div>
                <div id="explanation-box" class="hidden p-3 bg-blue-50 border-l-4 border-blue-500 text-sm text-blue-900 rounded"></div>
            </div>

            <div class="flex flex-wrap justify-between items-center gap-2 mt-6 pt-4 border-t border-slate-100">
                <button onclick="prevQuestion()" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold hover:bg-slate-300 cursor-pointer">⬅️ Câu trước</button>
                <div class="flex items-center space-x-2">
                    ${currentPracticePage > 1 ? `<button onclick="chonTrangLuyenTap(${currentPracticePage - 1})" class="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold cursor-pointer">⏪ Trang ${currentPracticePage - 1}</button>` : ''}
                    ${currentPracticePage < tongSoTrang ? `<button onclick="chonTrangLuyenTap(${currentPracticePage + 1})" class="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold cursor-pointer">Trang ${currentPracticePage + 1} ⏩</button>` : ''}
                </div>
                <button onclick="nextQuestion()" class="px-4 py-2 bg-blue-700 text-white rounded-lg text-sm font-semibold hover:bg-blue-800 cursor-pointer">Câu tiếp ➡️</button>
            </div>
        </div>
    `;

    practiceTab.innerHTML = html;
    renderQuestion();
}

function nhayDenCauTrongTrang(idx) {
    if (idx >= 0 && idx < questions.length) {
        currentIndex = idx;
        renderQuestion();
    }
}

async function taiRiengFileVocab() {
    try {
        let res = await fetch('./TuVung.json');
        if (res.ok) {
            let data = await res.json();
            if (Array.isArray(data)) hienThiDanhSachTuVung(data);
        }
    } catch (e) {}
}

async function taiRiengFileTinhToan() {
    let calcTab = document.getElementById('tab-calc') || document.getElementById('tab-tinh-toan') || document.getElementById('tab-4');
    if (!calcTab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabs[3]) calcTab = tabs[3];
    }
    if (!calcTab) return;

    try {
        let res = await fetch('./BaiTapTinhToan.json');
        if (res.ok) {
            let data = await res.json();
            let danhSach = Array.isArray(data) ? data : (data.data || data.questions || Object.values(data)[0] || []);
            if (Array.isArray(danhSach) && danhSach.length > 0) hienThiBaiTapTinhToan(danhSach);
        }
    } catch (e) {}
}

async function taiRiengFileAnToan() {
    let safetyTab = document.getElementById('tab-safety') || 
                    document.getElementById('tab-an-toan') || 
                    document.getElementById('tab-5') || 
                    document.getElementById('safety');
                  
    if (!safetyTab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabs[4]) safetyTab = tabs[4];
    }
    if (!safetyTab) return;

    safetyTab.innerHTML = `<div class="p-6 text-center text-slate-500">⏳ Đang tải câu hỏi nhận dạng an toàn...</div>`;

    try {
        let res = await fetch('./NhanDangHinhAnh.json');
        if (res.ok) {
            let data = await res.json();
            let danhSach = Array.isArray(data) ? data : (data.data || data.questions || Object.values(data)[0] || []);
            if (Array.isArray(danhSach) && danhSach.length > 0) {
                hienThiNhanDangAnToan(danhSach);
            }
        }
    } catch (e) {}
}

// ================= CÁC HÀM HỖ TRỢ GOOGLE DRIVE LINK =================
function convertDriveEmbedLink(url) {
    if (!url) return "";
    let match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/file/d/${match[1]}/preview`;
    }
    return url;
}

function convertDriveDirectLink(url) {
    if (!url) return "#";
    let match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/file/d/${match[1]}/view?usp=sharing`;
    }
    return url;
}

// ================= MODULE 5: AN TOÀN VỆ SINH =================
function hienThiNhanDangAnToan(danhSach) {
    let safetyTab = document.getElementById('tab-safety') || 
                    document.getElementById('tab-an-toan') || 
                    document.getElementById('tab-5') || 
                    document.getElementById('safety');
                  
    if (!safetyTab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabs[4]) safetyTab = tabs[4];
    }
    if (!safetyTab) return;

    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div class="border-b pb-3">
                <h2 class="text-lg font-bold text-blue-900">🛡️ 5. An Toàn Vệ Sinh & Nhận Dạng Hình Ảnh Nguy Cơ</h2>
                <p class="text-xs text-slate-500">安全衛生・画像認識問題 - Tổng số: ${danhSach.length} câu hỏi</p>
            </div>
            <div class="space-y-6 max-h-[700px] overflow-y-auto pr-2">
    `;

    danhSach.forEach((item, index) => {
        let chude = item.ChuDe || "Thực kỹ / An toàn vệ sinh";
        let tieude = item.TieuDeCau || `Câu ${index + 1}`;
        let deJP = item.DeBaigocJP || "";
        let deVN = item.DeBaigocVN || "";
        let giaithich = item.GiaiThich || "";
        let dapan = item.DapAnDung || "";
        
        let rawImgUrl = item.HinhAnhURL || item.LinkAnh || item.Image || "";
        let embedUrl = convertDriveEmbedLink(rawImgUrl);
        let directUrl = convertDriveDirectLink(rawImgUrl);

        let luachonList = [
            { text: item.LuaChon_A },
            { text: item.LuaChon_I },
            { text: item.LuaChon_U },
            { text: item.LuaChon_E },
            { text: item.LuaChon_O },
            { text: item.LuaChon_Ka }
        ].filter(opt => opt.text);

        htmlNoiDung += `
            <div class="p-5 bg-gradient-to-r from-blue-50/30 to-slate-50 border border-slate-200 rounded-xl shadow-sm space-y-4">
                <div class="flex justify-between items-center">
                    <span class="text-xs bg-red-100 text-red-800 px-2.5 py-1 rounded-full font-bold">${chude}</span>
                    <span class="text-sm font-bold text-blue-900">Câu ${index + 1}: ${tieude}</span>
                </div>
                ${embedUrl ? `
                    <div class="w-full bg-slate-900 rounded-xl p-2 border border-slate-300 shadow-inner space-y-2">
                        <iframe src="${embedUrl}" class="w-full h-[320px] rounded-lg border-0" allow="autoplay" loading="lazy"></iframe>
                        <div class="text-center pb-1">
                            <a href="${directUrl}" target="_blank" class="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg inline-flex items-center space-x-1 font-semibold transition">
                                <span>🔗 Mở hình ảnh lớn trên Google Drive</span>
                            </a>
                        </div>
                    </div>
                ` : ''}
                <div class="space-y-2 bg-white p-4 rounded-lg border border-slate-100">
                    <div class="text-slate-900 font-bold text-base whitespace-pre-line">🇯🇵 ${deJP}</div>
                    <div class="text-slate-600 text-sm italic whitespace-pre-line border-t pt-2">🇻🇳 ${deVN}</div>
                </div>
                <div class="space-y-2">
                    <p class="text-xs font-bold text-slate-500 uppercase">👉 Chọn phương án:</p>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        `;

        luachonList.forEach(opt => {
            htmlNoiDung += `
                <div onclick="toggleSafetyOption(this)" class="p-3 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-xl text-sm text-slate-800 font-medium transition shadow-2xs cursor-pointer flex items-center space-x-3 select-none">
                    <div class="w-6 h-6 flex items-center justify-center rounded-lg bg-slate-100 text-slate-600 font-bold text-xs shrink-0 box-mark border border-slate-300">◯</div>
                    <span>${opt.text}</span>
                </div>
            `;
        });

        htmlNoiDung += `
                    </div>
                </div>
                <button onclick="toggleSafetyAnswer(${index})" id="btn-safe-${index}" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2">
                    <span>👁️ Xem đáp án & Giải thích</span>
                </button>
                <div id="safe-ans-${index}" style="display: none;" class="space-y-3 pt-3 border-t border-slate-200">
                    <div class="p-3 bg-green-50 text-green-900 rounded-lg text-sm font-bold border border-green-200">
                        ✅ Đáp án đúng: ${dapan}
                    </div>
                    ${giaithich ? `<div class="p-3 bg-slate-100 text-slate-800 rounded-lg text-sm whitespace-pre-line border border-slate-200"><strong>💡 Giải thích chi tiết:</strong><br>${giaithich}</div>` : ''}
                </div>
            </div>
        `;
    });

    htmlNoiDung += `</div></div>`;
    safetyTab.innerHTML = htmlNoiDung;
}

// ================= MODULE 3: THI THỬ MÔ PHỎNG ĐỀ THI THẬT (62 BỘ ĐỀ - CHỈ TIẾNG NHẬT) =================
function hienThiManHinhChuanBiThiThu() {
    let examTab = document.getElementById('tab-exam') || 
                  document.getElementById('exam') || 
                  document.getElementById('tab-3');
    if (!examTab) {
        let tabs = document.querySelectorAll('.tab-content');
        examTab = tabs[2];
    }
    if (!examTab) return;

    if (examTimer) clearInterval(examTimer);

    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 max-w-3xl mx-auto">
            <div class="text-center space-y-2 border-b pb-4">
                <h2 class="text-xl font-bold text-blue-900">📝 3. Thi Thử Mô Phỏng Đề Thi Thật (模擬試験モード)</h2>
                <p class="text-sm text-slate-600">Đề thi chuẩn 100% tiếng Nhật (đã ẩn bản dịch tiếng Việt để rèn phản xạ đi thi):</p>
            </div>
            
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div class="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <div class="text-2xl font-bold text-blue-900">35 Câu</div>
                    <div class="text-xs text-slate-600 mt-1">Tổng số câu hỏi mỗi đề</div>
                </div>
                <div class="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <div class="text-2xl font-bold text-amber-800">60 Phút</div>
                    <div class="text-xs text-slate-600 mt-1">Thời gian làm bài có đồng hồ</div>
                </div>
                <div class="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div class="text-2xl font-bold text-emerald-800">62 Bộ Đề</div>
                    <div class="text-xs text-slate-600 mt-1">Chia đều trọn bộ 1.860 câu</div>
                </div>
            </div>

            <div class="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs text-slate-700">
                <div class="font-bold text-slate-900">📌 Cấu trúc chi tiết từng bộ đề (Không trùng câu giữa các đề):</div>
                <div>• <strong>Câu 1 đến Câu 30:</strong> Kiến thức chung & chuyên ngành gỗ (Mỗi đề 30 câu riêng biệt từ kho 1.860 câu).</div>
                <div>• <strong>Câu 31 & Câu 32:</strong> 2 câu nhận dạng an toàn / hình ảnh nguy cơ.</div>
                <div>• <strong>Câu 33:</strong> 1 bài tập tính toán thực chiến ngành gỗ.</div>
                <div>• <strong>Câu 34 & Câu 35:</strong> 2 câu quy trình sản xuất / ghép nối chuyên ngành.</div>
            </div>

            <div class="space-y-3">
                <label class="block text-sm font-bold text-slate-800 text-center">🎯 Chọn bộ đề thi thử muốn làm (Đề 1 → Đề 62):</label>
                <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[300px] overflow-y-auto p-2 border rounded-xl bg-slate-50/50">
    `;

    for (let i = 1; i <= 62; i++) {
        let cauBatDau = (i - 1) * 30 + 1;
        let cauKetThuc = i * 30;
        htmlNoiDung += `
            <button onclick="batDauThiThu(${i})" class="p-3 bg-white hover:bg-blue-600 hover:text-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 transition shadow-2xs cursor-pointer flex flex-col items-center justify-center">
                <span>Đề số ${i}</span>
                <span class="text-[10px] font-normal opacity-75">Câu ${cauBatDau}–${cauKetThuc} + 5 chuyên đề</span>
            </button>
        `;
    }

    htmlNoiDung += `
                </div>
            </div>
        </div>
    `;
    examTab.innerHTML = htmlNoiDung;
}

function khoiDongDongHoThiThu() {
    if (examTimer) clearInterval(examTimer);
    examTimer = setInterval(() => {
        examTimeRemaining--;
        let timerEl = document.getElementById('exam-timer-display');
        if (timerEl) {
            let mins = Math.floor(examTimeRemaining / 60);
            let secs = examTimeRemaining % 60;
            timerEl.innerText = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
            if (examTimeRemaining <= 300) {
                timerEl.className = "text-sm font-bold px-3 py-1 bg-red-600 text-white rounded-lg animate-pulse";
            }
        }
        if (examTimeRemaining <= 0) {
            clearInterval(examTimer);
            alert("⏰ Đã hết thời gian làm bài thi!");
            nopBaiThiThu();
        }
    }, 1000);
}

async function batDauThiThu(deSo) {
    let examTab = document.getElementById('tab-exam') || document.getElementById('exam') || document.getElementById('tab-3');
    if (!examTab) {
        let tabs = document.querySelectorAll('.tab-content');
        examTab = tabs[2];
    }
    if (!examTab) return;

    examTab.innerHTML = `<div class="p-10 text-center text-slate-600 font-bold">⏳ Đang khởi tạo Bộ đề số ${deSo} / 62...</div>`;

    let ds1860 = [];
    try {
        let res = await fetch('./CauHoi_1860.json');
        if (res.ok) {
            let data = await res.json();
            ds1860 = Array.isArray(data) ? data : (data.questions || data.data || Object.values(data)[0] || []);
        }
    } catch (e) {}
    if (ds1860.length === 0) ds1860 = tatCaCauHoi1860;

    let startIndex = (deSo - 1) * 30;
    let endIndex = startIndex + 30;
    let cum30Cau = ds1860.slice(startIndex, endIndex);

    if (cum30Cau.length < 30 && ds1860.length > 0) {
        let boSung = [...ds1860].sort(() => Math.random() - 0.5).slice(0, 30 - cum30Cau.length);
        cum30Cau = cum30Cau.concat(boSung);
    }

    let phan1860 = [...cum30Cau].sort(() => Math.random() - 0.5).map(q => ({
        ...q,
        _loaiCau: '1860',
        _dapAnChuan: q.DapAn || q.answer || q.DapAnDung || ""
    }));

    let dsAnToan = [];
    try {
        let res = await fetch('./NhanDangHinhAnh.json');
        if (res.ok) {
            let data = await res.json();
            dsAnToan = Array.isArray(data) ? data : (data.data || data.questions || Object.values(data)[0] || []);
        }
    } catch (e) {}
    let chonAnToan = [...dsAnToan].sort(() => Math.random() - 0.5).slice(0, 2);
    while (chonAnToan.length < 2) chonAnToan.push(phan1860[chonAnToan.length]);
    let cauAnToanList = chonAnToan.map(raw => ({
        ...raw,
        _loaiCau: 'antoan',
        _dapAnChuan: raw.DapAn || raw.answer || raw.DapAnDung || ""
    }));

    let dsTinhToan = [];
    try {
        let res = await fetch('./BaiTapTinhToan.json');
        if (res.ok) {
            let data = await res.json();
            let arr = Array.isArray(data) ? data : (data.data || data.questions || Object.values(data)[0] || []);
            dsTinhToan = arr.filter(item => item.__2 || item.DeBaigoc || item.question);
        }
    } catch (e) {}
    let rawTinhToan = dsTinhToan.length > 0 ? dsTinhToan[Math.floor(Math.random() * dsTinhToan.length)] : phan1860[0];
    let dapAnTinhToan = rawTinhToan.__5 || rawTinhToan.DapAnDung || rawTinhToan.answer || rawTinhToan.DapAn || "";
    let cauTinhToan = {
        ...rawTinhToan,
        _loaiCau: 'tinhtoan',
        _dapAnChuan: dapAnTinhToan
    };

    let fileQuyTrinhList = [
        "GhepNoi_Precut.json",
        "GhepNoi_Chip.json",
        "GhepNoi_Flooring.json",
        "GhepNoi_Tsukita.json",
        "GhepNoi_GoubanLVL.json",
        "GhepNoi_Shuuseizai.json",
        "GhepNoi_Seizai.json"
    ];
    let dsQuyTrinhTong = [];
    for (let tenFile of fileQuyTrinhList) {
        try {
            let res = await fetch(`./${tenFile}`);
            if (res.ok) {
                let data = await res.json();
                if (Array.isArray(data) && data.length > 1) {
                    let items = data.slice(1).map((item, idx) => {
                        let values = Object.values(item);
                        let buocSo = values[0] || (idx + 1);
                        return {
                            stt: buocSo,
                            hinhAnh: values[1] || "",
                            tuVungJP: values[2] || "",
                            nghiaVN: values[3] || "",
                            giaiThich: values[4] || "",
                            _loaiCau: 'quytrinh',
                            _dapAnChuan: `Đúng quy trình bước #${buocSo}`
                        };
                    }).filter(item => item.tuVungJP);
                    dsQuyTrinhTong = dsQuyTrinhTong.concat(items);
                }
            }
        } catch (e) {}
    }
    let chonQuyTrinh = [...dsQuyTrinhTong].sort(() => Math.random() - 0.5).slice(0, 2);
    while (chonQuyTrinh.length < 2) {
        chonQuyTrinh.push({
            ...phan1860[chonQuyTrinh.length + 2],
            _loaiCau: 'quytrinh',
            _dapAnChuan: phan1860[chonQuyTrinh.length + 2]._dapAnChuan
        });
    }

    examQuestions = [...phan1860, ...cauAnToanList, cauTinhToan, ...chonQuyTrinh];
    examCurrentIndex = 0;
    examUserAnswers = {};
    examTimeRemaining = 3600;
    currentExamLabel = `Bộ đề số ${deSo} / 62`;

    khoiDongDongHoThiThu();
    renderGiaoDienLamBaiThi();
}

function layThongTinHienThiCauThi(q, idx) {
    let tieudeCau = "";
    let noidungJP = "";
    let rawImgUrl = "";
    let options = [];

    if (q._loaiCau === 'antoan' || q.DeBaigocJP) {
        tieudeCau = q.TieuDeCau || "🛡️ 安全衛生・画像認識問題";
        noidungJP = q.DeBaigocJP || q.NoiDungJP || "";
        rawImgUrl = q.HinhAnhURL || q.LinkAnh || q.Image || "";
        options = [q.LuaChon_A, q.LuaChon_I, q.LuaChon_U, q.LuaChon_E, q.LuaChon_O, q.LuaChon_Ka].filter(Boolean);
    } else if (q._loaiCau === 'tinhtoan' || (q.__2 && !q.NoiDungJP)) {
        tieudeCau = q.__1 || q.TieuDeBai || "🧮 計算問題 (Keisan Mondai)";
        noidungJP = q.__2 || q.DeBaigoc || q.question || "";
        rawImgUrl = q.HinhAnhURL || q.LinkAnh || q.Image || "";
        options = q.options || [q.A, q.B, q.C, q.D].filter(Boolean);
        if (options.length === 0 && q._dapAnChuan) {
            options = [
                String(q._dapAnChuan),
                "選択肢 A",
                "選択肢 B",
                "選択肢 C"
            ];
        }
    } else if (q._loaiCau === 'quytrinh' || q.tuVungJP) {
        tieudeCau = "⚙️ 製造工程問題";
        noidungJP = q.tuVungJP || "";
        rawImgUrl = q.hinhAnh || "";
        options = [
            `Đúng quy trình bước #${q.stt || 'thực tế'}`,
            "Sai thứ tự quy trình sản xuất"
        ];
    } else {
        tieudeCau = q.TieuDeCau || q.TieuDe || `問題 ${idx + 1}`;
        noidungJP = q.NoiDungJP || q.question || q.DeBaigoc || "";
        rawImgUrl = q.HinhAnhURL || q.LinkAnh || q.Image || "";
        options = q.options || [q.A, q.B, q.C, q.D].filter(Boolean);
    }

    if (options.length === 0) {
        options = ["〇", "✖"];
    }

    return { tieudeCau, noidungJP, rawImgUrl, options };
}

function renderGiaoDienLamBaiThi() {
    let examTab = document.getElementById('tab-exam') || document.getElementById('exam') || document.getElementById('tab-3');
    if (!examTab) return;

    let q = examQuestions[examCurrentIndex];
    if (!q) return;

    let totalQ = examQuestions.length;
    let { tieudeCau, noidungJP, rawImgUrl, options } = layThongTinHienThiCauThi(q, examCurrentIndex);

    let embedUrl = convertDriveEmbedLink(rawImgUrl);
    let directUrl = convertDriveDirectLink(rawImgUrl);
    let selectedOpt = examUserAnswers[examCurrentIndex] || "";

    let mins = Math.floor(examTimeRemaining / 60);
    let secs = examTimeRemaining % 60;
    let formattedTime = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5 max-w-4xl mx-auto">
            <div class="flex justify-between items-center border-b pb-3 flex-wrap gap-2">
                <div>
                    <h2 class="text-base font-bold text-blue-900">📝 Đang làm: ${currentExamLabel} (模擬試験)</h2>
                    <p class="text-xs text-slate-500">Câu hỏi ${examCurrentIndex + 1} / ${totalQ}</p>
                </div>
                <div class="flex items-center space-x-3">
                    <div class="text-xs text-slate-600 font-bold">⏱️ Thời gian còn lại:</div>
                    <div id="exam-timer-display" class="text-sm font-bold px-3 py-1 ${examTimeRemaining <= 300 ? 'bg-red-600 animate-pulse' : 'bg-amber-600'} text-white rounded-lg shadow-xs">${formattedTime}</div>
                    <button onclick="xacNhanNopBai()" class="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition cursor-pointer">
                        🏁 Nộp bài
                    </button>
                </div>
            </div>

            <div class="p-5 bg-gradient-to-r from-blue-50/30 to-slate-50 border border-slate-200 rounded-xl space-y-4">
                <div class="flex justify-between items-center">
                    <span class="text-xs bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full font-bold">${tieudeCau}</span>
                    <span class="text-xs text-slate-500 font-semibold">問題 ${examCurrentIndex + 1}</span>
                </div>

                ${embedUrl ? `
                    <div class="w-full bg-slate-900 rounded-xl p-2 border border-slate-300 space-y-2">
                        <iframe src="${embedUrl}" class="w-full h-[280px] rounded-lg border-0" allow="autoplay" loading="lazy"></iframe>
                        <div class="text-center pb-1">
                            <a href="${directUrl}" target="_blank" class="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg inline-flex items-center space-x-1 font-semibold transition">
                                <span>🔗 Mở hình ảnh lớn trên Google Drive</span>
                            </a>
                        </div>
                    </div>
                ` : ''}

                <div class="bg-white p-4 rounded-lg border border-slate-100">
                    <div class="text-slate-900 font-bold text-base whitespace-pre-line">🇯🇵 ${noidungJP}</div>
                </div>

                <div class="space-y-2">
                    <p class="text-xs font-bold text-slate-500 uppercase">👉 解答を選択してください (Chọn đáp án):</p>
                    <div class="grid grid-cols-1 gap-2">
    `;

    options.forEach((opt, optIdx) => {
        let optText = typeof opt === 'object' ? (opt.text || JSON.stringify(opt)) : String(opt);
        let isChecked = selectedOpt === optText;
        let checkedClass = isChecked ? "bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs" : "bg-white hover:bg-slate-100 border-slate-200 text-slate-800 font-medium";
        htmlNoiDung += `
            <div onclick="chonDapAnThiThu(${optIdx})" class="p-3.5 border rounded-xl text-sm transition cursor-pointer flex items-center space-x-3 select-none ${checkedClass}">
                <div class="w-6 h-6 flex items-center justify-center rounded-lg bg-slate-100 text-slate-700 font-bold text-xs shrink-0 border">
                    ${isChecked ? '✓' : '◯'}
                </div>
                <span>${optText}</span>
            </div>
        `;
    });

    window._currentExamOptions = options.map(opt => typeof opt === 'object' ? (opt.text || JSON.stringify(opt)) : String(opt));

    htmlNoiDung += `
                    </div>
                </div>
            </div>

            <div class="flex justify-between items-center pt-2">
                <button onclick="cauTruocThiThu()" ${examCurrentIndex === 0 ? 'disabled class="px-4 py-2 bg-slate-200 text-slate-400 rounded-xl text-xs font-bold cursor-not-allowed"' : 'class="px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"'}>
                    ⬅️ Câu trước
                </button>
                <div class="flex gap-1 overflow-x-auto max-w-[300px] p-1">
    `;

    for (let i = 0; i < totalQ; i++) {
        let answeredClass = examUserAnswers[i] ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700";
        let currentClass = i === examCurrentIndex ? "ring-2 ring-blue-600 font-bold" : "";
        htmlNoiDung += `
            <button onclick="chuyenCauThiThu(${i})" class="w-7 h-7 rounded text-[11px] font-bold shrink-0 transition cursor-pointer ${answeredClass} ${currentClass}">
                ${i + 1}
            </button>
        `;
    }

    htmlNoiDung += `
                </div>
                <button onclick="cauSauThiThu()" ${examCurrentIndex === totalQ - 1 ? 'disabled class="px-4 py-2 bg-slate-200 text-slate-400 rounded-xl text-xs font-bold cursor-not-allowed"' : 'class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"'}>
                    Câu sau ➡️
                </button>
            </div>
        </div>
    `;

    examTab.innerHTML = htmlNoiDung;
}

function chonDapAnThiThu(optIdx) {
    if (window._currentExamOptions && window._currentExamOptions[optIdx] !== undefined) {
        examUserAnswers[examCurrentIndex] = window._currentExamOptions[optIdx];
        renderGiaoDienLamBaiThi();
    }
}

function chuyenCauThiThu(index) {
    examCurrentIndex = index;
    renderGiaoDienLamBaiThi();
}

function cauTruocThiThu() {
    if (examCurrentIndex > 0) {
        examCurrentIndex--;
        renderGiaoDienLamBaiThi();
    }
}

function cauSauThiThu() {
    if (examCurrentIndex < examQuestions.length - 1) {
        examCurrentIndex++;
        renderGiaoDienLamBaiThi();
    }
}

function xacNhanNopBai() {
    let soCauDaLam = Object.keys(examUserAnswers).length;
    let chuaLam = examQuestions.length - soCauDaLam;
    let msg = chuaLam > 0 ? `⚠️ Bạn còn ${chuaLam} câu chưa trả lời. Bạn có chắc chắn muốn nộp bài không?` : `✨ Bạn đã trả lời đủ tất cả các câu hỏi. Bạn có muốn nộp bài ngay bây giờ không?`;
    if (confirm(msg)) {
        nopBaiThiThu();
    }
}

function chuanHoaDapAn(str) {
    if (!str) return "";
    let s = String(str).trim();
    if (/^(〇|◯|○|o|true|đúng)/i.test(s) && s.length <= 12 && !s.includes("Sai")) {
        return "DUNG";
    }
    if (/^(✖|✕|×|x|false|sai)/i.test(s) && s.length <= 12) {
        return "SAI";
    }
    return s.toLowerCase().replace(/\s+/g, " ");
}

function kiemTraCauTraLoiDung(userAns, q) {
    if (!userAns) return false;
    let correctAns = q._dapAnChuan || q.DapAn || q.answer || q.DapAnDung || "";
    if (!correctAns) return false;

    let uNorm = chuanHoaDapAn(userAns);
    let cNorm = chuanHoaDapAn(correctAns);

    if (uNorm === cNorm) return true;

    let uRaw = String(userAns).trim().toLowerCase();
    let cRaw = String(correctAns).trim().toLowerCase();

    if (uRaw === cRaw) return true;

    if (cRaw.length <= 2) {
        return uRaw === cRaw || uRaw.startsWith(cRaw + ".") || uRaw.startsWith(cRaw + ")") || uRaw.startsWith(cRaw + " ") || uRaw.startsWith(cRaw + ":");
    }

    return uRaw.includes(cRaw) || cRaw.includes(uRaw);
}

function nopBaiThiThu() {
    if (examTimer) clearInterval(examTimer);

    let soCauDung = 0;
    let danhSachCauSai = [];

    examQuestions.forEach((q, index) => {
        let userAns = examUserAnswers[index] || "";
        if (kiemTraCauTraLoiDung(userAns, q)) {
            soCauDung++;
        } else {
            danhSachCauSai.push(q);
        }
    });

    window._wrongExamQuestions = danhSachCauSai;

    let totalQ = examQuestions.length;
    let soCauSai = totalQ - soCauDung;
    let phanTram = totalQ > 0 ? Math.round((soCauDung / totalQ) * 100) : 0;
    let ketQuaDat = soCauDung >= Math.ceil(totalQ * 0.7);

    let examTab = document.getElementById('tab-exam') || document.getElementById('exam') || document.getElementById('tab-3');
    if (!examTab) return;

    let htmlNoiDung = `
        <div class="bg-white p-8 rounded-xl border border-slate-200 shadow-sm space-y-6 max-w-2xl mx-auto text-center">
            <div class="space-y-2">
                <div class="text-5xl">${ketQuaDat ? '🎉' : '📚'}</div>
                <h2 class="text-2xl font-bold ${ketQuaDat ? 'text-emerald-600' : 'text-amber-600'}">
                    ${ketQuaDat ? 'CHÚC MỪNG BẠN ĐÃ THI ĐẠT!' : 'BẠN CẦN CỐ GẮNG ÔN TẬP THÊM!'}
                </h2>
                <p class="text-sm text-slate-500">Kết quả ${currentExamLabel} - Tokutei Ginou Ngành Gỗ</p>
            </div>

            <div class="grid grid-cols-3 gap-3">
                <div class="p-4 bg-slate-50 border rounded-xl">
                    <div class="text-3xl font-extrabold text-blue-900">${soCauDung} / ${totalQ}</div>
                    <div class="text-xs text-slate-600 mt-1">Số câu đúng</div>
                </div>
                <div class="p-4 bg-red-50/70 border border-red-200 rounded-xl">
                    <div class="text-3xl font-extrabold text-red-600">${soCauSai}</div>
                    <div class="text-xs text-red-700 mt-1">Số câu sai</div>
                </div>
                <div class="p-4 bg-slate-50 border rounded-xl">
                    <div class="text-3xl font-extrabold ${ketQuaDat ? 'text-emerald-600' : 'text-red-600'}">${phanTram}%</div>
                    <div class="text-xs text-slate-600 mt-1">Tỷ lệ chính xác</div>
                </div>
            </div>

            <div class="p-4 bg-blue-50 text-blue-900 rounded-xl text-xs font-semibold">
                ${ketQuaDat ? '🌟 Năng lực của bạn đã đạt tiêu chuẩn vượt qua kỳ thi thực tế tại Nhật Bản!' : '💡 Hãy bấm làm lại các câu đã sai bên dưới để nắm chắc kiến thức nhé!'}
            </div>

            <div class="pt-4 flex flex-wrap justify-center gap-3">
                ${soCauSai > 0 ? `
                    <button onclick="lamLaiCacCauDaSai()" class="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl transition shadow-sm cursor-pointer">
                        🎯 Làm lại ${soCauSai} câu đã sai
                    </button>
                ` : ''}
                <button onclick="hienThiManHinhChuanBiThiThu()" class="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition shadow-sm cursor-pointer">
                    🔄 Làm lại bộ đề mới
                </button>
            </div>
        </div>
    `;

    examTab.innerHTML = htmlNoiDung;
}

function lamLaiCacCauDaSai() {
    if (!window._wrongExamQuestions || window._wrongExamQuestions.length === 0) {
        alert("🎉 Tuyệt vời! Bạn không có câu nào sai cả!");
        return;
    }

    examQuestions = [...window._wrongExamQuestions];
    examCurrentIndex = 0;
    examUserAnswers = {};
    examTimeRemaining = Math.max(600, examQuestions.length * 90);
    currentExamLabel = `Ôn lại ${examQuestions.length} câu đã sai`;

    khoiDongDongHoThiThu();
    renderGiaoDienLamBaiThi();
}

// ================= MODULE 6: QUY TRÌNH SẢN XUẤT =================
async function taiRiengTatCaFileQuyTrinh() {
    let workflowTab = document.getElementById('process') || 
                      document.getElementById('tab-process') || 
                      document.getElementById('tab-workflow') || 
                      document.getElementById('tab-quy-trinh') || 
                      document.getElementById('tab-6') || 
                      document.getElementById('workflow');
                  
    if (!workflowTab) {
        let tabs = document.querySelectorAll('.tab-content');
        workflowTab = tabs[5] || tabs[6] || tabs[tabs.length - 1];
    }
    if (!workflowTab) return;

    workflowTab.innerHTML = `<div class="p-6 text-center text-slate-500">⏳ Đang tải dữ liệu quy trình sản xuất...</div>`;

    if (duLieuQuyTrinhKho.precut.length === 0) {
        const filesMap = {
            precut: "GhepNoi_Precut.json",
            seizai: "GhepNoi_Seizai.json",
            shuuseizai: "GhepNoi_Shuuseizai.json",
            goubanLVL: "GhepNoi_GoubanLVL.json",
            flooring: "GhepNoi_Flooring.json",
            tsukita: "GhepNoi_Tsukita.json",
            chip: "GhepNoi_Chip.json"
        };

        for (let key in filesMap) {
            try {
                let res = await fetch(`./${filesMap[key]}`);
                if (res.ok) {
                    let data = await res.json();
                    if (Array.isArray(data) && data.length > 1) {
                        let danhSachbuoc = data.slice(1).map((item, idx) => {
                            let values = Object.values(item);
                            return {
                                stt: values[0] || (idx + 1),
                                hinhAnh: values[1] || "",
                                tuVungJP: values[2] || "",
                                nghiaVN: values[3] || "",
                                giaiThich: values[4] || ""
                            };
                        }).filter(item => item.tuVungJP);

                        duLieuQuyTrinhKho[key] = danhSachbuoc;
                    }
                }
            } catch(e) {}
        }
    }

    hienThiGiaoDienQuyTrinh('precut');
}

function hienThiGiaoDienQuyTrinh(loaiHienTai) {
    let workflowTab = document.getElementById('process') || 
                      document.getElementById('tab-process') || 
                      document.getElementById('tab-workflow') || 
                      document.getElementById('tab-quy-trinh') || 
                      document.getElementById('tab-6') || 
                      document.getElementById('workflow');
    if (!workflowTab) {
        let tabs = document.querySelectorAll('.tab-content');
        workflowTab = tabs[5] || tabs[6] || tabs[tabs.length - 1];
    }
    if (!workflowTab) return;

    let danhSachHienTai = duLieuQuyTrinhKho[loaiHienTai] || [];

    let menuNutBam = [
        { id: 'precut', name: '🏠 Nhà Gỗ Pre-cut' },
        { id: 'seizai', name: '🪵 Xẻ Gỗ (Seizai)' },
        { id: 'shuuseizai', name: '🪵 Gỗ Ghép (Shuuseizai)' },
        { id: 'goubanLVL', name: '📦 Ván Ép / LVL' },
        { id: 'flooring', name: '🟫 Sàn Gỗ (Flooring)' },
        { id: 'tsukita', name: '📃 Ván Lạng (Tsukita)' },
        { id: 'chip', name: '🪵 Dăm Gỗ / Bột Giấy' }
    ];

    let anhDaiDien = (danhSachHienTai.length > 0 && danhSachHienTai[0].hinhAnh) ? danhSachHienTai[0].hinhAnh : "";
    let embedUrl = convertDriveEmbedLink(anhDaiDien);
    let directUrl = convertDriveDirectLink(anhDaiDien);

    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5">
            <div class="border-b pb-3">
                <h2 class="text-lg font-bold text-blue-900">⚙️ 6. Quy Trình Sản Xuất & Ghép Nối Chuyên Ngành Gỗ</h2>
                <p class="text-xs text-slate-500">木材加工・製造工程 (Kotei Mondai) - Hệ thống 7 quy trình thực chiến</p>
            </div>

            <div class="flex flex-wrap gap-2 pb-2 border-b border-slate-100">
    `;

    menuNutBam.forEach(item => {
        let activeClass = (item.id === loaiHienTai) ? "bg-blue-600 text-white font-bold shadow-sm" : "bg-slate-100 hover:bg-slate-200 text-slate-700";
        htmlNoiDung += `
            <button onclick="hienThiGiaoDienQuyTrinh('${item.id}')" class="px-3.5 py-2 rounded-xl text-xs transition cursor-pointer ${activeClass}">
                ${item.name}
            </button>
        `;
    });

    htmlNoiDung += `
            </div>

            ${embedUrl ? `
                <div class="w-full bg-slate-900 rounded-xl p-3 border border-slate-300 shadow-md space-y-2">
                    <div class="text-xs text-slate-200 font-bold uppercase tracking-wider text-center pb-1">🗺️ Sơ đồ tổng quan quy trình sản xuất</div>
                    <iframe src="${embedUrl}" class="w-full h-[320px] rounded-lg border-0" allow="autoplay" loading="lazy"></iframe>
                    <div class="text-center pt-1">
                        <a href="${directUrl}" target="_blank" class="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg inline-flex items-center space-x-1 font-semibold transition">
                            <span>🔗 Mở sơ đồ lớn trên Google Drive</span>
                        </a>
                    </div>
                </div>
            ` : ''}

            <div class="space-y-4 max-h-[500px] overflow-y-auto pr-2">
    `;

    if (danhSachHienTai.length === 0) {
        htmlNoiDung += `<div class="p-6 text-center text-slate-400">⏳ Đang tải dữ liệu quy trình...</div>`;
    } else {
        danhSachHienTai.forEach((item, index) => {
            htmlNoiDung += `
                <div class="p-4 bg-gradient-to-r from-blue-50/20 to-slate-50 border border-slate-200 rounded-xl shadow-sm space-y-2">
                    <div class="flex justify-between items-center">
                        <span class="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full font-bold">Bước #${item.stt || (index + 1)}</span>
                    </div>

                    <div class="space-y-1 bg-white p-3 rounded-lg border border-slate-100">
                        <div class="text-slate-900 font-bold text-base whitespace-pre-line">🇯🇵 ${item.tuVungJP}</div>
                        <div class="text-slate-600 text-sm italic whitespace-pre-line border-t pt-1">🇻🇳 ${item.nghiaVN}</div>
                    </div>

                    ${item.giaiThich ? `
                        <div class="p-2.5 bg-slate-100 text-slate-800 rounded-lg text-xs whitespace-pre-line border border-slate-200">
                            <strong>💡 Giải thích chi tiết:</strong> ${item.giaiThich}
                        </div>
                    ` : ''}
                </div>
            `;
        });
    }

    htmlNoiDung += `</div></div>`;
    workflowTab.innerHTML = htmlNoiDung;
}

function toggleSafetyOption(element) {
    let mark = element.querySelector('.box-mark');
    if (element.classList.contains('bg-amber-100')) {
        element.classList.remove('bg-amber-100', 'border-amber-400', 'text-amber-950', 'font-bold');
        element.classList.add('bg-white', 'border-slate-200', 'text-slate-800', 'font-medium');
        if (mark) {
            mark.classList.remove('bg-amber-500', 'text-white', 'border-amber-600');
            mark.classList.add('bg-slate-100', 'text-slate-600', 'border-slate-300');
            mark.innerText = "◯";
        }
    } else {
        element.classList.add('bg-amber-100', 'border-amber-400', 'text-amber-950', 'font-bold');
        element.classList.remove('bg-white', 'border-slate-200', 'text-slate-800', 'font-medium');
        if (mark) {
            mark.classList.add('bg-amber-500', 'text-white', 'border-amber-600');
            mark.classList.remove('bg-slate-100', 'text-slate-600', 'border-slate-300');
            mark.innerText = "✓";
        }
    }
}

function toggleSafetyAnswer(index) {
    let box = document.getElementById(`safe-ans-${index}`);
    let btn = document.getElementById(`btn-safe-${index}`);
    if (box && btn) {
        if (box.style.display === 'none') {
            box.style.display = 'block';
            btn.innerHTML = `<span>🙈 Thu gọn đáp án</span>`;
            btn.className = "px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2";
        } else {
            box.style.display = 'none';
            btn.innerHTML = `<span>👁️ Xem đáp án & Giải thích</span>`;
            btn.className = "px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2";
        }
    }
}

function parseTuVungJP(jpText) {
    if (!jpText) return { display: "", speech: "" };
    let hiraganaIndex = -1;
    for (let i = 0; i < jpText.length; i++) {
        let code = jpText.charCodeAt(i);
        if (code >= 0x3040 && code <= 0x309F) { hiraganaIndex = i; break; }
    }
    if (hiraganaIndex > 0) {
        return {
            display: `${jpText.substring(0, hiraganaIndex)} <span class="text-slate-500 font-normal text-sm">(${jpText.substring(hiraganaIndex)})</span>`,
            speech: jpText.substring(0, hiraganaIndex)
        };
    }
    return { display: jpText, speech: jpText };
}

function phatAmThanh(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        let utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ja-JP';
        utterance.rate = 0.85;
        window.speechSynthesis.speak(utterance);
    }
}

function hienThiDanhSachTuVung(danhSach) {
    let vocabTab = document.getElementById('tab-vocab') || document.getElementById('vocab');
    if (!vocabTab) return;
    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div class="flex justify-between items-center border-b pb-3">
                <h2 class="text-lg font-bold text-blue-900">📖 Từ Vựng Chuyên Ngành Gỗ (Tổng số: ${danhSach.length} từ)</h2>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pr-2">
    `;
    danhSach.forEach((item) => {
        let parsed = parseTuVungJP(item.TuVungJP || "");
        htmlNoiDung += `
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col justify-between">
                <div>
                    <div class="flex justify-between items-start">
                        <div class="flex items-center space-x-2">
                            <span class="text-base font-bold text-blue-900">${parsed.display}</span>
                            <button onclick="phatAmThanh('${parsed.speech.replace(/'/g, "\\'")}')" class="p-1.5 bg-blue-100 hover:bg-orange-500 text-blue-800 hover:text-white rounded-full transition cursor-pointer">🔊</button>
                        </div>
                        <span class="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-semibold">Trang ${item.TrangSo || 1}</span>
                    </div>
                    <p class="text-xs text-orange-600 font-medium mt-0.5">${item.Furigana ? `(${item.Furigana})` : ''}</p>
                </div>
                <div class="mt-3 pt-2 border-t border-slate-200/60 text-sm font-semibold text-slate-700">🇻🇳 ${item.NghiaVN || ''}</div>
            </div>
        `;
    });
    htmlNoiDung += `</div></div>`;
    vocabTab.innerHTML = htmlNoiDung;
}

function hienThiBaiTapTinhToan(danhSach) {
    let calcTab = document.getElementById('tab-calc') || document.getElementById('tab-tinh-toan') || document.getElementById('tab-4');
    if (!calcTab) {
        let tabs = document.querySelectorAll('.tab-content');
        if (tabs[3]) calcTab = tabs[3];
    }
    if (!calcTab) return;
    let danhSachBaiTap = danhSach.filter(item => item.__2 || item.DeBaigoc || item.question);
    let htmlNoiDung = `
        <div class="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div class="border-b pb-3">
                <h2 class="text-lg font-bold text-blue-900">🧮 Bài Tập Tính Toán Thực Chiến Ngành Gỗ</h2>
                <p class="text-xs text-slate-500">計算問題 (Keisan Mondai) - Tổng số: ${danhSachBaiTap.length} bài tập (Đáp án đã ẩn)</p>
            </div>
            <div class="space-y-4 max-h-[650px] overflow-y-auto pr-2">
    `;
    danhSachBaiTap.forEach((item, index) => {
        let chude = item[""] || item.ChuDe || "木材の材積と歩止まり計算";
        let tieude = item.__1 || item.TieuDeBai || `Bài ${index + 1}`;
        let debaigoc = item.__2 || item.DeBaigoc || item.question || "";
        let congthuc = item.__3 || item.CongThuc || "";
        let buocgiai = item.__4 || item.CacBướcGiai || item.GiaiThich || "";
        let dapan = item.__5 || item.DapAnDung || item.answer || "";
        htmlNoiDung += `
            <div class="p-5 bg-gradient-to-r from-blue-50/40 to-slate-50 border border-slate-200 rounded-xl shadow-sm space-y-3">
                <div class="flex justify-between items-center">
                    <span class="text-xs bg-orange-100 text-orange-800 px-2.5 py-1 rounded-full font-bold">${chude}</span>
                    <span class="text-sm font-bold text-blue-900">${tieude}</span>
                </div>
                <div class="text-slate-900 font-semibold text-base whitespace-pre-line bg-white p-3 rounded-lg border border-slate-100">
                    📝 ${debaigoc}
                </div>
                <button onclick="toggleAnswer(${index})" id="btn-${index}" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2">
                    <span>👁️ Xem đáp án & Hướng dẫn giải</span>
                </button>
                <div id="ans-${index}" style="display: none;" class="space-y-3 pt-3 border-t border-slate-200">
                    ${congthuc ? `<div class="p-3 bg-blue-50 text-blue-900 rounded-lg text-sm border border-blue-100"><strong>📐 Công thức:</strong> ${congthuc}</div>` : ''}
                    ${buocgiai ? `<div class="p-3 bg-slate-100 text-slate-800 rounded-lg text-sm whitespace-pre-line border border-slate-200"><strong>💡 Các bước giải:</strong><br>${buocgiai}</div>` : ''}
                    ${dapan ? `<div class="p-3 bg-green-50 text-green-900 rounded-lg text-sm font-bold border border-green-200">✅ Đáp án: ${dapan}</div>` : ''}
                </div>
            </div>
        `;
    });
    htmlNoiDung += `</div></div>`;
    calcTab.innerHTML = htmlNoiDung;
}

function toggleAnswer(index) {
    let box = document.getElementById(`ans-${index}`);
    let btn = document.getElementById(`btn-${index}`);
    if (box && btn) {
        if (box.style.display === 'none') {
            box.style.display = 'block';
            btn.innerHTML = `<span>🙈 Thu gọn đáp án</span>`;
            btn.className = "px-4 py-2 bg-slate-600 hover:bg-slate-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2";
        } else {
            box.style.display = 'none';
            btn.innerHTML = `<span>👁️ Xem đáp án & Hướng dẫn giải</span>`;
            btn.className = "px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg transition shadow-sm cursor-pointer flex items-center space-x-2";
        }
    }
}

function renderQuestion() {
    if (!questions || questions.length === 0) return;
    let q = questions[currentIndex];
    if (q.TuVungJP || q.ID_HinhAnh) { nextQuestion(); return; }

    let soThuTuTong = (currentPracticePage - 1) * SO_CAU_MOI_TRANG + currentIndex + 1;
    let progressEl = document.getElementById('quiz-progress');
    if (progressEl) progressEl.innerText = `Trang ${currentPracticePage} — Câu ${currentIndex + 1}/${questions.length} (Câu số ${soThuTuTong})`;

    // Cập nhật nút số câu đang chọn trong thanh chọn nhanh của trang
    questions.forEach((_, idx) => {
        let pill = document.getElementById(`practice-pill-${idx}`);
        if (pill) {
            if (idx === currentIndex) {
                pill.className = "px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer bg-blue-700 text-white border-blue-800";
            } else {
                pill.className = "px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer bg-white text-slate-700 border-slate-200 hover:bg-blue-50";
            }
        }
    });

    let questionTextEl = document.getElementById('question-text');
    if (questionTextEl) {
        questionTextEl.innerHTML = `
            <span class="text-blue-700 font-bold text-base">${q.TieuDeCau || q.TieuDe || `Câu ${soThuTuTong}`}</span><br>
            <div class="my-2 text-slate-900 font-semibold text-base whitespace-pre-line">${q.NoiDungJP || q.question || q.DeBaigoc || ""}</div>
            <div class="text-slate-500 text-sm italic">${q.NoiDungVN || ""}</div>
        `;
    }
    let optsContainer = document.getElementById('options-container');
    if (optsContainer) {
        optsContainer.innerHTML = '';
        let options = q.options || [q.A, q.B, q.C, q.D].filter(Boolean);
        if (options.length === 0) options = ["〇", "✖"];
        options.forEach(opt => {
            let btn = document.createElement('button');
            btn.className = "w-full text-left px-5 py-3.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-base font-bold transition cursor-pointer flex items-center justify-between mb-2 shadow-sm";
            btn.innerText = (opt === "〇") ? "〇 — Đúng" : ((opt === "✖") ? "✖ — Sai" : opt);
            let dapAnDung = q.DapAn || q.answer || q.DapAnDung;
            btn.onclick = () => checkAnswer(btn, opt, dapAnDung, q.GiaiThich);
            optsContainer.appendChild(btn);
        });
    }
    let expBox = document.getElementById('explanation-box');
    if (expBox) { expBox.classList.add('hidden'); expBox.innerText = ''; }
}

function checkAnswer(button, selectedOption, correctAnswer, explanation) {
    let optsContainer = document.getElementById('options-container');
    if (!optsContainer) return;
    let buttons = optsContainer.getElementsByTagName('button');
    for (let b of buttons) {
        b.disabled = true;
        if (correctAnswer && b.innerText.trim().includes(String(correctAnswer).trim())) {
            b.classList.add('bg-green-100', 'border-green-500', 'text-green-900', 'font-bold');
        }
    }
    if (correctAnswer && selectedOption.trim() === String(correctAnswer).trim()) {
        button.classList.add('bg-green-500', 'text-white', 'border-green-600');
        score++;
    } else {
        button.classList.add('bg-red-100', 'border-red-500', 'text-red-900');
    }
    let expBox = document.getElementById('explanation-box');
    if (expBox && explanation) {
        expBox.innerText = `💡 Giải thích: ${explanation}`;
        expBox.classList.remove('hidden');
    }
}

function nextQuestion() {
    if (currentIndex < questions.length - 1) {
        currentIndex++;
        renderQuestion();
    } else {
        let tongSoTrang = Math.max(1, Math.ceil(tatCaCauHoi1860.length / SO_CAU_MOI_TRANG));
        if (currentPracticePage < tongSoTrang) {
            if (confirm(`🎉 Bạn đã hoàn thành Trang ${currentPracticePage} (Đúng ${score}/${questions.length} câu).\nChuyển tiếp sang Trang ${currentPracticePage + 1} nhé?`)) {
                chonTrangLuyenTap(currentPracticePage + 1);
            }
        } else {
            alert(`🎉 Chúc mừng bạn đã hoàn thành trang cuối cùng! Số câu đúng trang này: ${score} / ${questions.length}`);
        }
    }
}

function prevQuestion() {
    if (currentIndex > 0) { currentIndex--; renderQuestion(); }
}
