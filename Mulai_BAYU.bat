@echo off
title Server BAYU (J.A.R.V.I.S)
echo ===================================================
echo MENYALAKAN SISTEM PUSAT BAYU...
echo ===================================================
echo.
echo Pastikan jendela hitam ini tetap terbuka!
echo (Jika jendela ini ditutup, BAYU akan offline)
echo.

:: Otomatis membuka Google Chrome ke alamat BAYU
start http://127.0.0.1:8080

:: Menjalankan server Python buatan Bayu (Mendukung pencarian YouTube tanpa batas)
python server.py
