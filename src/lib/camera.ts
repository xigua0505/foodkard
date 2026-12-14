import { Capacitor } from '@capacitor/core';

export interface PickedImage {
  dataUrl: string;
  width?: number;
  height?: number;
}

export function canUseNativeCamera(): boolean {
  return Capacitor.isNativePlatform();
}

export async function pickFoodImage(source: 'camera' | 'photos'): Promise<PickedImage | null> {
  if (!canUseNativeCamera()) return null;
  try {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
    const photo = await Camera.getPhoto({
      quality: 82,
      width: 1280,
      allowEditing: false,
      resultType: CameraResultType.DataUrl,
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      correctOrientation: true,
      saveToGallery: false,
      promptLabelHeader: '选择食物照片',
      promptLabelPhoto: '从相册选择',
      promptLabelPicture: '拍一张',
      promptLabelCancel: '取消',
    });
    if (!photo.dataUrl) return null;
    return { dataUrl: photo.dataUrl };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel/i.test(message)) return null;
    if (/permission|denied/i.test(message)) {
      throw new Error('没有相机或相册权限，请在系统设置里允许好好吃饭访问');
    }
    throw new Error(`无法获取照片：${message.slice(0, 120)}`);
  }
}
