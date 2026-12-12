#!/bin/bash
# 构建 Nym IPA：clang/lld + iPhoneOS SDK + ldid
set -e
cd "$(dirname "$0")"
SDK="${SDK:-$HOME/iPhoneOS.sdk}"
APP=Payload/zhscq.app
rm -rf Payload nym.ipa
mkdir -p "$APP/www"
cp -r www/* "$APP/www/"
cp ios/app-icon-1024.png "$APP/AppIcon.png"
cat > "$APP/Info.plist" << 'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDisplayName</key><string>Nym</string>
	<key>CFBundleExecutable</key><string>zhscq</string>
	<key>CFBundleIdentifier</key><string>com.sky466.nym</string>
	<key>CFBundleName</key><string>zhscq</string>
	<key>CFBundlePackageType</key><string>APPL</string>
	<key>CFBundleShortVersionString</key><string>1.0</string>
	<key>CFBundleVersion</key><string>45</string>
	<key>LSRequiresIPhoneOS</key><true/>
	<key>MinimumOSVersion</key><string>14.0</string>
	<key>NSPhotoLibraryUsageDescription</key><string>选择图片作为壁纸</string>
	<key>UILaunchScreen</key><dict/>
	<key>UISupportedInterfaceOrientations</key>
	<array><string>UIInterfaceOrientationPortrait</string></array>
</dict>
</plist>
PLIST
clang -target arm64-apple-ios14.0 -isysroot "$SDK" -fobjc-arc -O2 -fuse-ld=lld \
  -framework UIKit -framework WebKit -framework Foundation \
  -o "$APP/zhscq" ios/main.m
ldid -Sios/entitlements-nym.plist -Icom.sky466.nym -tTROLLTROLL "$APP/zhscq"
find Payload -type d -exec chmod 755 {} +
find Payload -type f -exec chmod 644 {} +
chmod 755 "$APP/zhscq"
zip -qr nym.ipa Payload
echo "built nym.ipa"
