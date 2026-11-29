#!/usr/bin/env python3
"""Patcht yue2.cpp: Liegt der KV-Cache über der Grenze (Umgebungsvariable YUE_KV_GB), wird er im Arbeitsspeicher statt im Grafikspeicher angelegt.
Aufruf: python3 yue_kv_patch.py <pfad-zu-yue2.cpp>"""
import sys, pathlib
p = pathlib.Path(sys.argv[1]) / "src" / "qwen3-lm.h"
s = p.read_text(encoding="utf-8")
if "YUE_KV_GB" in s:
    print("schon gepatcht"); sys.exit(0)
old = """    kv->buf = ggml_backend_alloc_ctx_tensors(kv->ctx, kv->backend);
    if (!kv->buf) {"""
new = """    size_t kv_total = (size_t) n_sets * L * 2 * D * S * Nkv * ggml_type_size(GGML_TYPE_F16);
    const char * cap_env = getenv("YUE_KV_GB");
    double cap_gb = cap_env ? atof(cap_env) : 0.0;
    if (cap_gb > 0.0 && (double) kv_total > cap_gb * 1073741824.0) {
        // Grenze erreicht: KV-Cache in den Arbeitsspeicher (angeheftet, falls der Treiber das kann)
        ggml_backend_dev_t gdev = ggml_backend_get_device(kv->backend);
        ggml_backend_buffer_type_t hbt = gdev ? ggml_backend_dev_host_buffer_type(gdev) : NULL;
        if (!hbt) {
            ggml_backend_dev_t cdev = ggml_backend_dev_by_type(GGML_BACKEND_DEVICE_TYPE_CPU);
            hbt = cdev ? ggml_backend_dev_buffer_type(cdev) : NULL;
        }
        if (hbt) {
            kv->buf = ggml_backend_alloc_ctx_tensors_from_buft(kv->ctx, hbt);
        }
        fprintf(stderr, "[LM-KV] Grenze %.1f GB < %.1f GB: KV-Cache liegt im Arbeitsspeicher%s\\n", cap_gb,
                (double) kv_total / 1073741824.0, kv->buf ? "" : " (FEHLGESCHLAGEN, versuche Grafikspeicher)");
    }
    if (!kv->buf) {
        kv->buf = ggml_backend_alloc_ctx_tensors(kv->ctx, kv->backend);
    }
    if (!kv->buf) {"""
assert old in s
s = s.replace(old, new, 1)
if "<cstdlib>" not in s:
    s = s.replace("#pragma once", "#pragma once\n#include <cstdlib>", 1)
p.write_text(s, encoding="utf-8")
print("gepatcht")
