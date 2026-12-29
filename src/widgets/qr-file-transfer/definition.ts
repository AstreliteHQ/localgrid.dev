import { lazy } from 'react'
import { ScanQrCode } from 'lucide-react'
import type { WidgetDefinition } from '@/widgets/types'

export const qrFileTransferDefinition: WidgetDefinition = {
  id: 'qr-file-transfer',
  name: 'QR File Transfer',
  description: 'Send a small file or text to another device as an animated QR code, and receive one with the camera',
  category: 'files',
  icon: ScanQrCode,
  defaultSize: { w: 4, h: 6 },
  minSize: { w: 3, h: 5 },
  component: lazy(() => import('./QrFileTransferWidget')),
  keywords: [
    'qr',
    'qr code',
    'transfer',
    'send',
    'receive',
    'camera',
    'scan',
    'scanner',
    'air gap',
    'offline',
    'share',
    'file',
    'phone',
  ],
}
