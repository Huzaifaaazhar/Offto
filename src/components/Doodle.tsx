import React, { useMemo, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { wobblePath } from '@/lib/inkPath';
import { useTheme } from '@/theme';

/**
 * The notebook's paper: a faint dot grid like a bullet journal, drawn once behind a page. It stays still while the content
 * scrolls over it, which costs one SVG instead of one per screenful.
 */
export function PaperGrid() {
  const { mode } = useTheme();
  const dot = mode === 'dark' ? 'rgba(239,232,218,0.13)' : 'rgba(27,25,22,0.16)';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="paperDots" width={22} height={22} patternUnits="userSpaceOnUse">
            <Circle cx={11} cy={11} r={0.85} fill={dot} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#paperDots)" />
      </Svg>
    </View>
  );
}

/** A dashed rule drawn with a slight sag, in place of a hairline. */
export function DashedRule({ color, style, seed = 3 }: { color?: string; style?: StyleProp<ViewStyle>; seed?: number }) {
  const { c } = useTheme();
  const [w, setW] = useState(0);
  const d = useMemo(() => (w ? wobblePath(`M0 3 L${w * 0.33} 3 L${w * 0.66} 3 L${w} 3`, seed, 0.9) : ''), [w, seed]);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: 6, alignSelf: 'stretch' }, style]}>
      {w > 0 && (
        <Svg width={w} height={6}>
          <Path d={d} stroke={color ?? c.border} strokeWidth={1.6} strokeDasharray="5 6" strokeLinecap="round" fill="none" opacity={0.9} />
        </Svg>
      )}
    </View>
  );
}

/** A vertical dotted line that joins one stop to the next, like a path drawn on a map. */
export function DottedLine({ height, color, style }: { height: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const d = useMemo(() => wobblePath(`M5 1 L5 ${height / 2} L5 ${height - 1}`, 11, 0.8), [height]);
  return (
    <View style={[{ width: 10, height }, style]}>
      <Svg width={10} height={height}>
        <Path d={d} stroke={color ?? c.textFaint} strokeWidth={2.2} strokeDasharray="1 6" strokeLinecap="round" fill="none" opacity={0.75} />
      </Svg>
    </View>
  );
}

/** A curly pen arrow with a dot at its tail, the kind drawn beside a heading. */
export function DoodleArrow({ style, color }: { style?: StyleProp<ViewStyle>; color?: string }) {
  const { c } = useTheme();
  const ink = color ?? c.text;
  const body = useMemo(() => wobblePath('M8 74 C40 30 96 20 150 40', 5, 0.8), []);
  const head = useMemo(() => wobblePath('M142 28 L152 41 L136 46', 6, 0.6), []);
  const dots = useMemo(() => wobblePath('M30 86 C60 78 100 82 130 76', 7, 0.8), []);
  return (
    <View pointerEvents="none" style={[{ width: 190, height: 96 }, style]}>
      <Svg width={190} height={96} viewBox="0 0 190 96">
        <Path d={body} stroke={ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Path d={head} stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={14} cy={76} r={5} fill={c.textFaint} />
        <Path d={dots} stroke={ink} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" fill="none" opacity={0.55} />
      </Svg>
    </View>
  );
}
