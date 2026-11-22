/**
 * Bảng màu chuẩn được chuyển đổi chính xác từ global.css (OKLCH sang sRGB Hex)
 * Đồng bộ 100% với giao diện ICAMS-FE
 */

export const colors = {
  // === Light Mode Tokens (từ :root) ===
  background: '#F1F1F1',            // --background: oklch(0.9581 0 0)
  foreground: '#29323D',            // --foreground: oklch(0.3134 0.0234 253.6270)
  card: '#F5F8FA',                  // --card: oklch(0.9774 0.0042 236.4961)
  cardForeground: '#131814',        // --card-foreground: oklch(0.2022 0.0110 151.1628)
  popover: '#FFFFFF',               // --popover: oklch(1.0000 0 0)
  popoverForeground: '#1B2328',     // --popover-foreground: oklch(0.2505 0.0149 235.6259)
  primary: '#4288C9',               // --primary: oklch(0.6112 0.1217 248.9572) (ICAMS Cyan-Blue)
  primaryForeground: '#FFFFFF',     // --primary-foreground: oklch(1.0000 0 0)
  primaryDark: '#3065B0',           // Biến thể tối của primary
  primaryLight: '#E8F1FA',          // Biến thể sáng của primary
  secondary: '#DCE3E9',             // --secondary: oklch(0.9122 0.0111 243.6627)
  secondaryForeground: '#464E53',   // --secondary-foreground: oklch(0.4186 0.0133 235.1330)
  muted: '#DEE6ED',                 // --muted: oklch(0.9209 0.0128 244.2626)
  mutedForeground: '#7D8283',       // --muted-foreground: oklch(0.6027 0.0062 211.0375)
  accent: '#DCE3E9',                // --accent: oklch(0.9122 0.0111 243.6627)
  accentForeground: '#1B2328',      // --accent-foreground: oklch(0.2505 0.0149 235.6259)
  destructive: '#EF4444',           // Báo lỗi / hành động hủy
  destructiveForeground: '#FFFFFF',
  border: '#D4DADB',                // --border: oklch(0.8840 0.0067 208.7806)
  input: '#A7ADB4',                 // --input: oklch(0.7450 0.0121 252.1201)
  ring: '#4288C9',                  // --ring: oklch(0.6112 0.1217 248.9572)

  // === Biểu đồ & Chỉ số (Charts) ===
  chart1: '#3065B0',                // --chart-1
  chart2: '#87A7F5',                // --chart-2
  chart3: '#C4CED8',                // --chart-3
  chart4: '#D3DEF0',                // --chart-4
  chart5: '#2D5BB4',                // --chart-5

  // === Sidebar Tokens ===
  sidebar: '#EEF2F5',               // --sidebar: oklch(0.9590 0.0059 239.8204)
  sidebarForeground: '#3A3D3D',     // --sidebar-foreground: oklch(0.3571 0.0041 196.9738)
  sidebarPrimary: '#4288C9',        // --sidebar-primary
  sidebarBorder: '#D4DADB',

  // === Aliases tương thích cho React Native Components ===
  textPrimary: '#29323D',           // tương đương foreground
  textSecondary: '#7D8283',         // tương đương mutedForeground
  textMuted: '#A7ADB4',             // tương đương input placeholder
  surface: '#FFFFFF',               // tương đương popover
  error: '#EF4444',
  errorBg: '#FEF2F2',
  success: '#10B981',
  successBg: '#ECFDF5',
  cardShadow: 'rgba(0, 0, 0, 0.06)',

  // === Dark Mode Tokens (từ .dark) ===
  dark: {
    background: '#111111',          // --background: oklch(0.1776 0 0)
    foreground: '#B6BBC3',          // --foreground: oklch(0.7905 0.0126 259.8241)
    card: '#242526',                // --card: oklch(0.2638 0.0024 247.9155)
    cardForeground: '#F5F7FA',      // --card-foreground: oklch(0.9755 0.0045 258.3245)
    popover: '#2E2F30',             // --popover: oklch(0.3046 0.0023 247.9001)
    popoverForeground: '#E2E4E5',   // --popover-foreground: oklch(0.9176 0.0026 228.7865)
    primary: '#5795D9',             // --primary: oklch(0.6576 0.1208 252.0832)
    primaryForeground: '#FFFFFF',
    secondary: '#F5F8FA',           // --secondary: oklch(0.9774 0.0042 236.4961)
    secondaryForeground: '#2E2F30',
    muted: '#191A1B',               // --muted: oklch(0.2171 0.0025 247.9411)
    mutedForeground: '#A9B1B7',     // --muted-foreground: oklch(0.7559 0.0125 239.9659)
    accent: '#15171A',              // --accent: oklch(0.2038 0.0067 258.3676)
    accentForeground: '#EEF2F5',    // --accent-foreground: oklch(0.9590 0.0059 239.8204)
    destructive: '#EF4444',
    destructiveForeground: '#FFFFFF',
    border: '#383B3E',              // --border: oklch(0.3506 0.0066 248.0169)
    input: '#4A4E52',               // --input: oklch(0.4217 0.0084 248.0280)
    ring: '#5795D9',                // --ring: oklch(0.6576 0.1208 252.0832)
  },
};
