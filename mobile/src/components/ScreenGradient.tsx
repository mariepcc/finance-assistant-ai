import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

export function ScreenGradient() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const { width, height } = size;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {width > 0 && height > 0 ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient
              id="screen"
              x1="0"
              y1="0"
              x2="0"
              y2={height}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor="#EEF0F3" />
              <Stop offset="0.45" stopColor="#F5F5F6" />
              <Stop offset="1" stopColor="#FBF7F4" />
            </LinearGradient>
            <RadialGradient
              id="glowTop"
              cx={width * 0.9}
              cy={height * 0.05}
              r={width * 0.8}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor="#D6DCE4" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#D6DCE4" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient
              id="glowBottom"
              cx={width * 0.05}
              cy={height * 0.85}
              r={width * 0.9}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor="#EDE4DC" stopOpacity={0.45} />
              <Stop offset="1" stopColor="#EDE4DC" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill="url(#screen)" />
          <Rect x={0} y={0} width={width} height={height} fill="url(#glowTop)" />
          <Rect x={0} y={0} width={width} height={height} fill="url(#glowBottom)" />
        </Svg>
      ) : null}
    </View>
  );
}
