"""APK 서명 v2 검사 (apksigner 대신): 서명 블록 위치·내용 해시·RSA 서명·인증서 지문·assets HTML 일치
python3 tools/apk/verify_apk.py 앱.apk [비교할 index.html]"""
import sys, struct, hashlib, zipfile
from cryptography import x509
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding

def lp(b, o):
    n = struct.unpack_from('<I', b, o)[0]; return b[o + 4:o + 4 + n], o + 4 + n

def verify(path, html=None):
    data = open(path, 'rb').read()
    eocd = data.rfind(b'PK\x05\x06'); cd_size, cd_off = struct.unpack('<II', data[eocd + 12:eocd + 20])
    assert data[cd_off - 16:cd_off] == b'APK Sig Block 42', 'v2 서명 블록 없음'
    size = struct.unpack('<Q', data[cd_off - 24:cd_off - 16])[0]; blk_start = cd_off - size - 8
    assert struct.unpack('<Q', data[blk_start:blk_start + 8])[0] == size, '블록 크기 불일치'
    o, v2 = blk_start + 8, None
    while o < cd_off - 24:
        ln = struct.unpack('<Q', data[o:o + 8])[0]; pid = struct.unpack('<I', data[o + 8:o + 12])[0]
        if pid == 0x7109871a: v2 = data[o + 12:o + 8 + ln]
        o += 8 + ln
    assert v2, 'v2 서명 쌍 없음'
    signers, _ = lp(v2, 0); signer, _ = lp(signers, 0)
    sd, p = lp(signer, 0); sigs, p = lp(signer, p); pub, p = lp(signer, p)
    digests, q = lp(sd, 0); certs, q = lp(sd, q)
    d0, _ = lp(digests, 0); alg = struct.unpack_from('<I', d0, 0)[0]; dig, _ = lp(d0, 4)
    c0, _ = lp(certs, 0); cert = x509.load_der_x509_certificate(c0)
    s0, _ = lp(sigs, 0); salg = struct.unpack_from('<I', s0, 0)[0]; sig, _ = lp(s0, 4)
    assert alg == salg == 0x0103, '알고리즘'
    cert.public_key().verify(sig, sd, padding.PKCS1v15(), hashes.SHA256())  # 서명 확인 (틀리면 예외)
    # 내용 해시: 서명 블록을 뺀 세 구간 (EOCD의 중앙 디렉터리 위치는 블록 시작으로 바꿔서)
    eo = bytearray(data[eocd:]); struct.pack_into('<I', eo, 16, blk_start)
    secs = [data[:blk_start], data[cd_off:eocd], bytes(eo)]
    ch = [hashlib.sha256(b'\xa5' + struct.pack('<I', len(s[i:i + (1 << 20)])) + s[i:i + (1 << 20)]).digest() for s in secs for i in range(0, len(s), 1 << 20)]
    top = hashlib.sha256(b'\x5a' + struct.pack('<I', len(ch)) + b''.join(ch)).digest()
    assert top == dig, '내용 해시 불일치'
    fp = cert.fingerprint(hashes.SHA256()).hex()
    z = zipfile.ZipFile(path); names = z.namelist()
    same = None
    if html: same = z.read('assets/index.html') == open(html, 'rb').read()
    return {'v2': True, 'cert_sha256': fp, 'files': len(names), 'html_same': same, 'manifest': 'AndroidManifest.xml' in names}

if __name__ == '__main__':
    print(verify(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
