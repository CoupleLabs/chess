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
