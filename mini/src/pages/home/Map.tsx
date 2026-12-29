import { useRef, useState } from 'react';
import Taro from '@tarojs/taro';
import { Button, Image, MovableArea, MovableView, View, type ITouchEvent } from '@tarojs/components';

type Pin = { name: string; point: number[]; locked?: boolean; enter: () => void };
export function MapView({ pins }: { pins: Pin[] }) {
  const [walker, setWalker] = useState({ x: 12, y: 60 });
  const drag = useRef({ x: 0, y: 0, moved: false });
  return (
    <MovableArea className="map">
      <MovableView direction="all" className="terrain">
        <View
          className="terrain-inner"
          onTouchStart={(e) => {
            const touch = (e as ITouchEvent).touches[0];
            drag.current = { x: touch.clientX, y: touch.clientY, moved: false };
          }}
          onTouchMove={(e) => {
            const touch = (e as ITouchEvent).touches[0];
            if (Math.hypot(touch.clientX - drag.current.x, touch.clientY - drag.current.y) > 6)
              drag.current.moved = true;
          }}
          onClick={(e) => {
            if (drag.current.moved) return;
            const { x, y } = e.detail;
            Taro.createSelectorQuery()
              .select('.terrain')
              .boundingClientRect((r) => {
                const b = Array.isArray(r) ? r[0] : r;
                if (b)
                  setWalker({
                    x: Math.max(3, Math.min(96, (100 * (x - b.left)) / b.width)),
                    y: Math.max(5, Math.min(90, (100 * (y - b.top)) / b.height)),
                  });
              })
              .exec();
          }}
        >
          <Image className="map-art" src="/assets/quest-sky-isle.jpg" mode="aspectFill" />
          <Image src="/assets/guide.png" mode="aspectFit" className="walker" style={{ left: walker.x + '%', top: walker.y + '%' }}/>
          {pins.map((pin) => (
            <Button
              key={pin.name}
              className="landmark"
              disabled={pin.locked}
              style={{ left: pin.point[0] + '%', top: pin.point[1] + '%' }}
              onClick={(e) => {
                e.stopPropagation();
                if (!drag.current.moved) pin.enter();
              }}
            >
              {pin.name}
            </Button>
          ))}
        </View>
      </MovableView>
    </MovableArea>
  );
}
