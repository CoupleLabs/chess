import { useState } from 'react';
import Taro from '@tarojs/taro';
import { soundEnabled } from '../../sound';
import { Button, Image, ScrollView, Text, View } from '@tarojs/components';

export function SkyBackground() {
  return <Image className="sky-background" src="/assets/quest-sky-clouds.jpg" mode="scaleToFill" />;
}
export function Badge({ icon }: { icon: number }) {
  return (
    <View className="sky-badge">
      <Image
        src="/assets/sky-icons.png"
        mode="scaleToFill"
        style={{ left: -100 * (icon % 4) + '%', top: -100 * Math.floor(icon / 4) + '%' }}
      />
    </View>
  );
}
export function Guide({ text }: { text: string }) {
  return (
    <View className="guide">
      <Image src="/assets/guide.png" mode="aspectFit" />
      <Text>{text}</Text>
    </View>
  );
}
export function Strip({
  items,
  active,
  choose,
  limit,
  steps = false,
}: {
  items: string[];
  active: number;
  choose: (i: number) => void;
  limit?: number;
  steps?: boolean;
}) {
  const prefix = steps ? 'step' : items.length === 4 ? 'module' : 'choice';
  return (
    <ScrollView
      scrollX
      enhanced
      showScrollbar={false}
      scrollIntoView={prefix + Math.max(0, active - 1)}
      className={'strip' + (steps ? ' step-strip' : '')}
    >
      {items.map((label, i) => (
        <Button
          id={prefix + i}
          key={label}
          disabled={limit !== undefined && i > limit}
          className={active === i ? 'selected' : ''}
          onClick={() => choose(i)}
        >
          {label}
        </Button>
      ))}
    </ScrollView>
  );
}

export function NavSymbol({ back = false }: { back?: boolean }) {
  return (
    <View className="sky-badge nav-symbol">
      <Image src="/assets/sky-nav.png" mode="scaleToFill" style={{ left: back ? '-100%' : '0', top: 0 }} />
    </View>
  );
}
export function DeviceSettings() {
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(soundEnabled);
  return (
    <>
      <Button className="nav-tool" ariaLabel="设置" onClick={() => setOpen(true)}>
        <NavSymbol />
      </Button>
      {open && (
        <View className="settings-cover" onClick={() => setOpen(false)}>
          <View className="device-settings" onClick={(e) => e.stopPropagation()}>
            <Text className="title">游戏设置</Text>
            <Button
              onClick={() => {
                try {
                  Taro.setStorageSync('sky.sound.off', sound);
                  setSound(!sound);
                } catch {
                  Taro.showToast({ title: '无法保存偏好', icon: 'none' });
                }
              }}
            >
              棋盘音效 · {sound ? '已开启' : '已关闭'}
            </Button>
            <Text>偏好保存在本设备，适用于所有学员。</Text>
            <Button className="primary" onClick={() => setOpen(false)}>
              完成
            </Button>
          </View>
        </View>
      )}
    </>
  );
}
