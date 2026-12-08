import { useState } from 'react';
import { cn } from '../../lib/utils.js';

/**
 * Responsive image with a blurred placeholder while it loads.
 * The wrapper decides the size; the image fills it.
 */
export function SmartImage({ image, alt, sizes = '100vw', className, imgClassName, priority = false, fit = 'cover' }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn('relative overflow-hidden bg-surface-2', className)}
      style={!loaded && image.blur ? { backgroundImage: `url(${image.blur})`, backgroundSize: 'cover' } : undefined}
    >
      {failed ? (
        <span className="absolute inset-0 grid place-items-center p-4 text-center text-xs text-muted">{alt}</span>
      ) : (
        <img
          src={image.url}
          srcSet={image.srcSet}
          sizes={sizes}
          alt={alt}
          width={image.width}
          height={image.height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          // a cached image can finish before React attaches onLoad
          ref={(node) => {
            if (node?.complete && node.naturalWidth) setLoaded(true);
          }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'size-full transition-[opacity,transform] duration-700',
            fit === 'cover' ? 'object-cover' : 'object-contain',
            loaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      )}
    </div>
  );
}
