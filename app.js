// ===============================
// STATE APLIKASI
// ===============================
const state = {
    tugas: [],
    matkul: [],
    filter: "semua",
    keyword: "",
    loading: false,
    error: null
};

// ===============================
// ELEMEN DOM
// ===============================
const formTugas = document.getElementById("formTugas");
const inputJudul = document.getElementById("judulTugas");
const selectMatkul = document.getElementById("mataKuliah");
const inputDeadline = document.getElementById("deadline");
const btnTambah = document.getElementById("btnTambah");
const formError = document.getElementById("formError");
const daftarEl = document.getElementById("daftarTugas");
const counterEl = document.getElementById("jumlahTugas");
const inputCari = document.getElementById("cariTugas");
const filterButtons = document.querySelectorAll(".filter-btn");
const selectMode = document.getElementById("apiMode");
const btnRefresh = document.getElementById("btnRefresh");

// ===============================
// 04. HELPER api()
// Selalu cek res.ok dan lempar Error berisi pesan server
// ===============================
async function api(url, options = {}) {
    const config = {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    };

    const res = await fetch(url, config);

    if (!res.ok) {
        let pesan = `Request gagal (HTTP ${res.status})`;
        try {
            const errData = await res.json();
            if (errData && (errData.message || errData.error)) {
                pesan = errData.message || errData.error;
            }
        } catch (_) {
            // Biarkan pesan default jika respons error bukan JSON
        }
        throw new Error(pesan);
    }

    // 204 No Content (mis. DELETE) tidak memiliki body JSON
    if (res.status === 204) {
        return null;
    }

    return res.json();
}

// ===============================
// 01 & 05. MUAT DATA PARALEL (Promise.all)
// ===============================
async function muatDataAwal() {
    state.loading = true;
    state.error = null;
    render();

    try {
        const [dataTugas, dataMatkul] = await Promise.all([
            api("/api/tugas"),
            api("/api/matkul")
        ]);

        state.tugas = dataTugas;
        state.matkul = dataMatkul;
        renderMatkulOptions();
    } catch (err) {
        state.error = err.message || "Gagal memuat data dari server.";
    } finally {
        state.loading = false;
        render();
    }
}

function renderMatkulOptions() {
    if (!selectMatkul || state.matkul.length === 0) return;

    const sebelumnya = selectMatkul.value;
    selectMatkul.innerHTML = state.matkul
        .map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
        .join("");

    if (sebelumnya && state.matkul.includes(sebelumnya)) {
        selectMatkul.value = sebelumnya;
    }
}

// Mencegah XSS sederhana saat render string dari server
function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

// ===============================
// RENDER UI (loading, error, kosong, sukses)
// ===============================
function render() {
    // Update jumlah tugas aktif
    const jumlahAktif = state.tugas.filter((t) => !t.selesai).length;
    counterEl.textContent = `${jumlahAktif} tugas aktif`;

    // Update tombol filter aktif
    filterButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.filter === state.filter);
    });

    // State: Loading (skeleton)
    if (state.loading) {
        daftarEl.innerHTML = `
            <li class="state-box" style="display:block;">
                <div class="skeleton" style="width: 70%;"></div>
                <div class="skeleton" style="width: 45%;"></div>
                <span>Memuat daftar tugas dari server...</span>
            </li>
        `;
        return;
    }

    // State: Error + tombol Coba lagi
    if (state.error) {
        daftarEl.innerHTML = `
            <li class="state-box error" style="display:block;">
                <div>${escapeHtml(state.error)}</div>
                <button type="button" id="btnCobaLagi">Coba lagi</button>
            </li>
        `;
        const btnCobaLagi = document.getElementById("btnCobaLagi");
        if (btnCobaLagi) {
            btnCobaLagi.addEventListener("click", muatDataAwal);
        }
        return;
    }

    // Filter berdasarkan status & kata kunci pencarian
    const q = state.keyword.trim().toLowerCase();
    const hasilFilter = state.tugas.filter((tugas) => {
        if (state.filter === "aktif" && tugas.selesai) return false;
        if (state.filter === "selesai" && !tugas.selesai) return false;
        if (q && !tugas.judul.toLowerCase().includes(q) && !tugas.matkul.toLowerCase().includes(q)) {
            return false;
        }
        return true;
    });

    // State: Kosong
    if (hasilFilter.length === 0) {
        daftarEl.innerHTML = `
            <li class="state-box" style="display:block;">
                ${q ? "Tidak ada tugas yang cocok dengan pencarian." : "Belum ada tugas di daftar ini."}
            </li>
        `;
        return;
    }

    // State: Sukses
    daftarEl.innerHTML = hasilFilter
        .map(
            (tugas) => `
            <li data-id="${tugas.id}" class="${tugas.selesai ? "tugasSelesai" : ""}">
                <input
                    type="checkbox"
                    class="checkboxSelesai"
                    ${tugas.selesai ? "checked" : ""}
                >
                <span class="judulTugas">
                    <strong>${escapeHtml(tugas.judul)}</strong>
                    <small>${escapeHtml(tugas.matkul)} &middot; deadline ${escapeHtml(tugas.deadline || "-")}</small>
                </span>
                <button type="button" class="hapusButton" data-aksi="hapus">Hapus</button>
            </li>
        `
        )
        .join("");
}

// ===============================
// 02. TAMBAH TUGAS (POST /api/tugas)
// ===============================
formTugas.addEventListener("submit", async function (event) {
    event.preventDefault();
    formError.textContent = "";

    const payload = {
        judul: inputJudul.value.trim(),
        matkul: selectMatkul.value,
        deadline: inputDeadline.value
    };

    // Tombol nonaktif selama mengirim
    btnTambah.disabled = true;
    btnTambah.textContent = "Mengirim...";

    try {
        const tugasBaru = await api("/api/tugas", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        state.tugas.push(tugasBaru);
        formTugas.reset();
        renderMatkulOptions();
        render();
    } catch (err) {
        formError.textContent = err.message || "Gagal menambahkan tugas.";
    } finally {
        btnTambah.disabled = false;
        btnTambah.textContent = "Tambah";
    }
});

// ===============================
// 03. SELESAI & HAPUS (EVENT DELEGATION + OPTIMISTIC UPDATE)
// ===============================
daftarEl.addEventListener("click", async function (event) {
    const item = event.target.closest("li[data-id]");
    if (!item) return;

    const id = Number(item.dataset.id);
    const idx = state.tugas.findIndex((t) => t.id === id);
    if (idx === -1) return;

    // DELETE /api/tugas/:id (204)
    if (event.target.classList.contains("hapusButton")) {
        formError.textContent = "";
        const backup = state.tugas.slice();

        // Optimistic update: hapus di UI dulu
        state.tugas = state.tugas.filter((t) => t.id !== id);
        render();

        try {
            await api(`/api/tugas/${id}`, { method: "DELETE" });
        } catch (err) {
            // Batalkan jika server gagal
            state.tugas = backup;
            formError.textContent = `Gagal menghapus tugas: ${err.message}`;
            render();
        }
        return;
    }

    // PATCH /api/tugas/:id
    if (event.target.classList.contains("checkboxSelesai")) {
        formError.textContent = "";
        const selesaiBaru = event.target.checked;
        const selesaiLama = state.tugas[idx].selesai;

        // Optimistic update: ubah di UI dulu
        state.tugas[idx] = { ...state.tugas[idx], selesai: selesaiBaru };
        render();

        try {
            const updated = await api(`/api/tugas/${id}`, {
                method: "PATCH",
                body: JSON.stringify({ selesai: selesaiBaru })
            });
            // Perbarui state dari respons server
            state.tugas = state.tugas.map((t) => (t.id === id ? updated : t));
            render();
        } catch (err) {
            // Batalkan jika server gagal
            state.tugas = state.tugas.map((t) =>
                t.id === id ? { ...t, selesai: selesaiLama } : t
            );
            formError.textContent = `Gagal memperbarui status: ${err.message}`;
            render();
        }
    }
});

// ===============================
// FILTER STATUS
// ===============================
filterButtons.forEach((btn) => {
    btn.addEventListener("click", function () {
        state.filter = btn.dataset.filter;
        render();
    });
});

// ===============================
// BONUS: PENCARIAN DENGAN DEBOUNCE
// ===============================
let debounceTimer = null;
inputCari.addEventListener("input", function (event) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        state.keyword = event.target.value;
        render();
    }, 300);
});

// ===============================
// KONTROL MODE JARINGAN (DEMO) & REFRESH
// ===============================
selectMode.addEventListener("change", function (event) {
    if (window.__API) {
        window.__API.setMode(event.target.value);
    }
});

btnRefresh.addEventListener("click", muatDataAwal);

// ===============================
// JALANKAN SAAT HALAMAN DIBUKA
// ===============================
muatDataAwal();
