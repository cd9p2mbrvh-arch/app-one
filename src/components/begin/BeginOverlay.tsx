import { useId } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme, type TimeOfDay } from '@/theme';
import { withAlpha } from '@/theme/color';

import type { BeginTransition } from './transitions';

type Point = { x: number; y: number };

type Props = {
  kind: BeginTransition;
  /** 0 → 1 over the transition. */
  progress: Animated.Value;
  /** Where Begin was tapped (the button's centre). */
  origin: Point;
  width: number;
  height: number;
};

/** Where the sun or moon sits in each scene, as a fraction of the screen. */
const LIGHT: Record<TimeOfDay, { x: number; y: number; color: string }> = {
  morning: { x: 0.75, y: 0.13, color: '#FFE7B0' },
  noon: { x: 0.5, y: 0.34, color: '#FFD08A' },
  night: { x: 0.72, y: 0.15, color: '#DDE6F7' },
};

/** Glows are drawn this small and scaled up on the GPU. */
const GLOW = 128;

const range = (p: Animated.Value, input: number[], output: number[]) =>
  p.interpolate({ inputRange: input, outputRange: output, extrapolate: 'clamp' });

/**
 * How the setup screen itself moves during a transition (it sits under the
 * overlay). Every transition ends with the screen gone.
 */
export function setupScreenMotion(kind: BeginTransition, p: Animated.Value, origin: Point) {
  switch (kind) {
    case 'breath':
      return {
        opacity: range(p, [0, 0.5], [1, 0]),
        transform: [{ scale: range(p, [0, 0.5], [1, 0.96]) }],
      };
    case 'orb':
      return {
        opacity: range(p, [0, 0.45], [1, 0]),
        transformOrigin: `${origin.x}px ${origin.y}px`,
        transform: [{ scale: range(p, [0, 0.45], [1, 0.15]) }],
      };
    case 'scene':
      return {
        opacity: range(p, [0, 0.5], [1, 0]),
        transform: [{ translateY: range(p, [0, 0.5], [0, 50]) }],
      };
    case 'ripple':
      return { opacity: range(p, [0, 0.55], [1, 0]) };
    case 'curtain':
      return { opacity: range(p, [0.5, 0.9], [1, 0]) };
  }
}

/** A soft round glow drawn with a radial gradient. */
function Glow({ size, color, core = 0.95 }: { size: number; color: string; core?: number }) {
  const id = `glow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={core} />
          <Stop offset="0.55" stopColor={color} stopOpacity={core * 0.6} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The moving parts of each Begin transition, drawn over the setup screen. */
export function BeginOverlay({ kind, progress: p, origin, width, height }: Props) {
  const { backdrop, period } = useTheme();
  const centre = { x: width / 2, y: height * 0.42 };
  const reach = 2 * Math.hypot(width, height);

  if (kind === 'breath') {
    // A soft breath of light grows from the button, then settles into the middle.
    // The glow is drawn small and stretched by the GPU: a soft glow looks the same,
    // and the phone never has to repaint a screen-sized image.
    const k = reach / GLOW;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="begin-overlay">
        <Animated.View
          style={{
            position: 'absolute',
            left: origin.x - GLOW / 2,
            top: origin.y - GLOW / 2,
            width: GLOW,
            height: GLOW,
            opacity: range(p, [0, 0.12, 0.6, 1], [0, 0.75, 0.75, 0]),
            transform: [
              { translateX: range(p, [0.35, 1], [0, centre.x - origin.x]) },
              { translateY: range(p, [0.35, 1], [0, centre.y - origin.y]) },
              { scale: range(p, [0, 0.55, 1], [0.02 * k, k, 170 / GLOW]) },
            ],
          }}
        >
          <Glow size={GLOW} color="#FFFFFF" core={0.9} />
        </Animated.View>
      </View>
    );
  }

  if (kind === 'orb') {
    // Everything gathers into a glowing orb that floats up and opens out.
    const size = 84;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="begin-overlay">
        <Animated.View
          style={{
            position: 'absolute',
            left: origin.x - size / 2,
            top: origin.y - size / 2,
            width: size,
            height: size,
            opacity: range(p, [0, 0.1, 0.8, 1], [0, 1, 1, 0]),
            transform: [
              { translateX: range(p, [0.4, 0.75], [0, centre.x - origin.x]) },
              { translateY: range(p, [0.4, 0.75], [0, centre.y - origin.y]) },
              { scale: range(p, [0, 0.4, 0.75, 1], [0.05, 1, 1, 2.2]) },
            ],
          }}
        >
          <Glow size={size} color={backdrop.glass === 'dark' ? '#DDE6F7' : '#D6E6F4'} core={1} />
        </Animated.View>
      </View>
    );
  }

  if (kind === 'scene') {
    // The screen melts away and you drift towards the sun (or the moon).
    const light = LIGHT[period];
    const k = Math.max(width, height) / GLOW;
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="begin-overlay">
        <Animated.View
          style={{
            position: 'absolute',
            left: light.x * width - GLOW / 2,
            top: light.y * height - GLOW / 2,
            width: GLOW,
            height: GLOW,
            opacity: range(p, [0, 0.3, 1], [0, 0.85, 0.55]),
            transform: [{ scale: range(p, [0, 1], [0.25 * k, 3.2 * k]) }],
          }}
        >
          <Glow size={GLOW} color={light.color} />
        </Animated.View>
      </View>
    );
  }

  if (kind === 'ripple') {
    // Gentle rings spread from the tap and wash the screen in calm.
    const rings = [0, 0.14, 0.28];
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="begin-overlay">
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: backdrop.gradient[1],
              opacity: range(p, [0, 0.6, 1], [0, 0.45, 0.3]),
            },
          ]}
        />
        {rings.map((delay) => (
          <Animated.View
            key={delay}
            style={{
              position: 'absolute',
              left: origin.x - reach / 2,
              top: origin.y - reach / 2,
              width: reach,
              height: reach,
              borderRadius: reach / 2,
              borderWidth: 3,
              borderColor: withAlpha('#FFFFFF', 0.9),
              opacity: range(p, [delay, delay + 0.05, delay + 0.65], [0, 1, 0]),
              transform: [{ scale: range(p, [delay, delay + 0.65], [0.02, 1]) }],
            }}
          />
        ))}
      </View>
    );
  }

  // curtain: a frosted glass curtain rises over the screen.
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="begin-overlay">
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height: height + 40,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          overflow: 'hidden',
          borderTopWidth: 2,
          borderColor: withAlpha('#FFFFFF', 0.85),
          transform: [{ translateY: range(p, [0, 0.65], [height, 0]) }],
        }}
      >
        {/* A frosted look without a live blur: a moving blur is very costly to draw. */}
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: withAlpha(backdrop.gradient[1], 0.92) },
          ]}
        />
      </Animated.View>
    </View>
  );
}
