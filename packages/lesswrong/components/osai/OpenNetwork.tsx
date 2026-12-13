import React from 'react';
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { osaiNavyAccent } from './osaiColors';

const styles = defineStyles('OpenNetwork', (theme: ThemeType) => ({
  links: {
    stroke: osaiNavyAccent,
    strokeWidth: 1,
    opacity: 0.22,
  },
  node: {
    fill: osaiNavyAccent,
    opacity: 0.55,
  },
  bright: {
    fill: theme.palette.text.alwaysWhite,
    animation: 'osaiNetworkPulse 4s ease-in-out infinite',
    '@media (prefers-reduced-motion: reduce)': {
      animation: 'none',
    },
  },
  '@keyframes osaiNetworkPulse': {
    '0%, 100%': { opacity: 0.35 },
    '50%': { opacity: 1 },
  },
}));

const width = 800;
const height = 900;
const columns = 8;
const rows = 9;

/** A grid of points, each nudged by a fixed amount so it looks scattered but never changes. */
const nodes = Array.from({ length: columns * rows }, (_, i) => {
  const nudge = (seed: number) => (((i * seed) % 97) / 97) - 0.5;
  return {
    x: Math.round(((i % columns) + 0.5 + (nudge(37) * 0.8)) * (width / columns)),
    y: Math.round((Math.floor(i / columns) + 0.5 + (nudge(61) * 0.8)) * (height / rows)),
    r: 2.5 + (i % 3),
    bright: i % 11 === 4,
  };
});

const links = nodes.flatMap((node, i) => [
  ...((i % columns) < columns - 1 && i % 5 !== 0 ? [[node, nodes[i + 1]]] : []),
  ...(i + columns < nodes.length && i % 3 !== 0 ? [[node, nodes[i + columns]]] : []),
]);

/** The open network from osaidefense.org's front page, as a quiet background on navy. */
const OpenNetwork = ({ className }: { className?: string }) => {
  const classes = useStyles(styles);
  return <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
    <g className={classes.links}>
      {links.map(([a, b], i) => <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />)}
    </g>
    {nodes.map((node, i) => <circle
      key={i} cx={node.x} cy={node.y} r={node.r}
      className={node.bright ? classes.bright : classes.node}
      style={node.bright ? { animationDelay: `${(i % 7) * 0.6}s` } : undefined}
    />)}
  </svg>;
};

export default OpenNetwork;
