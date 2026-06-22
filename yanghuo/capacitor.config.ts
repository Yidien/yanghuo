import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yanghuo.app',
  appName: '养火',
  webDir: 'dist',
  android: {
    // 软键盘弹出时调整布局，不遮挡输入框
    adjustResize: true,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
    },
  },
};

export default config;