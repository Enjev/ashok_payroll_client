import { useEffect, RefObject } from 'react';

export const useGridFiller = (gridRef: RefObject<HTMLElement | null>, itemSelector: string, minColWidth = 150, gap = 12) => {
  useEffect(() => {
    const fillLastRowGap = () => {
      if (!gridRef.current) return;
      const gridEl = gridRef.current;
      const items = Array.from(gridEl.querySelectorAll<HTMLElement>(itemSelector));
      if (items.length === 0) return;
      
      const containerWidth = gridEl.clientWidth;
      if (containerWidth === 0) return;

      const colCount = Math.floor((containerWidth + gap) / (minColWidth + gap));
      
      // Reset previously set spans
      items.forEach(i => i.style.gridColumn = '');
      
      if (colCount > 1) {
          const remainder = items.length % colCount;
          if (remainder !== 0) {
            const lastItem = items[items.length - 1];
            lastItem.style.gridColumn = `span ${colCount - remainder + 1}`;
          }
      }
    };

    // Use ResizeObserver for more accurate container width tracking
    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(() => {
        fillLastRowGap();
      });
    });
    
    if (gridRef.current) {
        observer.observe(gridRef.current);
    }
    
    return () => {
      observer.disconnect();
    };
  }, [gridRef, itemSelector, minColWidth, gap]);
};