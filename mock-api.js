// Mock REST API di browser untuk mengintercept fetch('/api/...')
// Mendukung __API.setMode("normal" | "lambat" | "offline")
(function () {
    const STORAGE_KEY = "mock_api_tugas_v2";
    const DEFAULT_TUGAS = [
        {
            id: 1,
            judul: "Lab 10 event delegation",
            matkul: "Pemrograman Web",
            deadline: "2026-10-08",
            selesai: false
        },
        {
            id: 2,
            judul: "Ringkasan materi async/await",
            matkul: "Pemrograman Web",
            deadline: "2026-10-10",
            selesai: false
        }
    ];

    const DAFTAR_MATKUL = [
        "Pemrograman Web",
        "Basis Data",
        "Jaringan Komputer",
        "Rekayasa Perangkat Lunak"
    ];

    let mode = "normal"; // "normal" | "lambat" | "offline"

    function loadDB() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {
            // abaikan error parse
        }
        return DEFAULT_TUGAS.map((item) => ({ ...item }));
    }

    function saveDB(data) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (_) {
            // abaikan error storage
        }
    }

    let db = loadDB();

    function delay(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function jsonResponse(body, status = 200) {
        return new Response(JSON.stringify(body), {
            status,
            headers: { "Content-Type": "application/json" }
        });
    }

    function emptyResponse(status = 204) {
        return new Response(null, { status });
    }

    const originalFetch = window.fetch.bind(window);

    window.fetch = async function (input, init = {}) {
        const url = typeof input === "string" ? input : input.url;
        const method = (init.method || "GET").toUpperCase();

        // Hanya intercept endpoint /api/...
        if (!url.startsWith("/api/")) {
            return originalFetch(input, init);
        }

        // Simulasi latensi jaringan
        if (mode === "lambat") {
            await delay(1400);
        } else {
            await delay(250);
        }

        // Simulasi offline
        if (mode === "offline") {
            throw new TypeError("Failed to fetch: jaringan sedang offline.");
        }

        // GET /api/matkul
        if (url === "/api/matkul" && method === "GET") {
            return jsonResponse(DAFTAR_MATKUL, 200);
        }

        // GET /api/tugas
        if (url === "/api/tugas" && method === "GET") {
            return jsonResponse(db.map((t) => ({ ...t })), 200);
        }

        // POST /api/tugas
        if (url === "/api/tugas" && method === "POST") {
            let body = {};
            try {
                body = JSON.parse(init.body || "{}");
            } catch (_) {
                return jsonResponse({ message: "Body JSON tidak valid." }, 400);
            }

            const judul = (body.judul || "").trim();
            if (judul.length < 3) {
                return jsonResponse(
                    { message: "Judul tugas minimal 3 karakter." },
                    400
                );
            }

            const tugasBaru = {
                id: Date.now(),
                judul,
                matkul: body.matkul || DAFTAR_MATKUL[0],
                deadline: body.deadline || "-",
                selesai: false
            };

            db.push(tugasBaru);
            saveDB(db);
            return jsonResponse(tugasBaru, 201);
        }

        // PATCH /api/tugas/:id & DELETE /api/tugas/:id
        const match = url.match(/^\/api\/tugas\/(\d+)$/);
        if (match) {
            const id = Number(match[1]);
            const idx = db.findIndex((t) => t.id === id);

            if (idx === -1) {
                return jsonResponse({ message: "Tugas tidak ditemukan." }, 404);
            }

            if (method === "PATCH") {
                let body = {};
                try {
                    body = JSON.parse(init.body || "{}");
                } catch (_) {
                    return jsonResponse({ message: "Body JSON tidak valid." }, 400);
                }

                db[idx] = { ...db[idx], ...body, id };
                saveDB(db);
                return jsonResponse(db[idx], 200);
            }

            if (method === "DELETE") {
                db.splice(idx, 1);
                saveDB(db);
                return emptyResponse(204);
            }
        }

        return jsonResponse({ message: "Endpoint tidak ditemukan." }, 404);
    };

    // Ekspos kontrol global untuk pengujian di Console
    window.__API = {
        setMode(newMode) {
            const valid = ["normal", "lambat", "offline"];
            if (!valid.includes(newMode)) {
                console.warn(`Mode tidak valid: "${newMode}". Gunakan: ${valid.join(", ")}`);
                return;
            }
            mode = newMode;
            console.info(`[Mock API] Mode diubah ke: ${mode}`);
        },
        getMode() {
            return mode;
        },
        reset() {
            db = DEFAULT_TUGAS.map((item) => ({ ...item }));
            saveDB(db);
            console.info("[Mock API] Data di-reset ke bawaan.");
        }
    };
})();
