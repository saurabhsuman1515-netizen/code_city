import { ImageResponse } from 'next/og';

export const alt = 'CodeCity — Every Codebase Has a Living Story';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '72px',
          color: '#F3F7F4',
          background: 'radial-gradient(circle at 75% 45%, #123826 0, #060A08 58%)',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ color: '#34C785', fontSize: 24, letterSpacing: 8 }}>CODECITY</div>
        <div style={{ marginTop: 32, fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>
          Your codebase, brought to life.
        </div>
        <div style={{ marginTop: 28, color: '#9BAE9F', fontSize: 25 }}>
          Architecture, risk signals, and dependencies in 3D.
        </div>
        <div style={{ position: 'absolute', right: 92, bottom: 86, display: 'flex', alignItems: 'flex-end', gap: 14 }}>
          {[116, 188, 144, 238, 164, 205, 132].map((height, index) => (
            <div
              key={index}
              style={{
                width: 48,
                height,
                borderRadius: '8px 8px 2px 2px',
                background: ['#34C785', '#4BA6A8', '#D4743B'][index % 3],
                borderTop: '5px solid #D4A853',
              }}
            />
          ))}
        </div>
        <div style={{ position: 'absolute', right: 68, top: 170, width: 330, height: 2, background: '#4BA6A8', transform: 'rotate(21deg)' }} />
      </div>
    ),
    size
  );
}
