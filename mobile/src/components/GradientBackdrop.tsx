import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export const GradientBackdrop = memo(function GradientBackdrop({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  if (width === 0 || height === 0) return null;
  return (
    <Svg style={styles.backdrop} width={width} height={height}>
      <Defs>
        <LinearGradient
          id="soft"
          x1="0"
          y1="0"
          x2={width}
          y2={height}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0" stopColor="#E6E9FF" />
          <Stop offset="0.55" stopColor="#F1ECFF" />
          <Stop offset="1" stopColor="#FFEFE6" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#soft)" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0 },
});
