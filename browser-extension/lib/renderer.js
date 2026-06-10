/**
 * Sober Copilot — Mathematical & Data Renderer
 *
 * Renders:
 *   - LaTeX formulas (via KaTeX)
 *   - Advanced charts (via ECharts)
 *   - Matrix/tensor displays
 *   - Function plots
 *   - Scientific data visualizations
 *
 * All rendering is data-driven — the AI produces a declarative spec,
 * this module renders it objectively without interpretation.
 */

const Renderer = {

  /**
   * Render a LaTeX formula into a DOM element.
   *
   * @param {string} formula - LaTeX source (without $$ delimiters)
   * @param {HTMLElement} container - Target element
   * @param {object} [opts] - KaTeX options
   */
  renderLatex(formula, container, opts = {}) {
    if (typeof katex === 'undefined') {
      container.textContent = `[KaTeX not loaded] ${formula}`;
      return;
    }
    try {
      katex.render(formula, container, {
        throwOnError: false,
        displayMode: opts.displayMode ?? true,
        ...opts
      });
    } catch (err) {
      container.textContent = `[Render Error] ${formula}: ${err.message}`;
    }
  },

  /**
   * Render an ECharts chart into a container.
   *
   * @param {HTMLElement} container - Target DOM element
   * @param {object} option - ECharts option object
   * @returns {object} The chart instance
   */
  renderChart(container, option) {
    if (typeof echarts === 'undefined') {
      container.textContent = '[ECharts not loaded]';
      return null;
    }
    const chart = echarts.init(container);
    chart.setOption(option);
    // Auto-resize
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(container);
    return chart;
  },

  /**
   * Render a matrix/2D array as a formatted display.
   *
   * @param {number[][]} matrix - 2D array of numbers
   * @param {HTMLElement} container
   * @param {object} [opts]
   * @param {number} [opts.precision=4] - Decimal places
   * @param {string[]} [opts.rowLabels] - Labels for each row
   * @param {string[]} [opts.colLabels] - Labels for each column
   * @param {boolean} [opts.heatmap=true] - Apply heatmap coloring
   */
  renderMatrix(matrix, container, opts = {}) {
    const precision = opts.precision ?? 4;
    const rowLabels = opts.rowLabels ?? [];
    const colLabels = opts.colLabels ?? [];
    const heatmap = opts.heatmap ?? true;

    // Flatten for min/max (for heatmap)
    const flat = matrix.flat();
    const min = Math.min(...flat);
    const max = Math.max(...flat);
    const range = max - min || 1;

    const table = document.createElement('table');
    table.className = 'matrix-table';
    table.style.cssText = `
      border-collapse: collapse;
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      font-size: 11px;
      margin: 8px 0;
    `;

    // Header row
    if (colLabels.length > 0) {
      const thead = document.createElement('thead');
      const headerRow = document.createElement('tr');
      if (rowLabels.length > 0) {
        const corner = document.createElement('th');
        corner.textContent = '';
        headerRow.appendChild(corner);
      }
      colLabels.forEach(label => {
        const th = document.createElement('th');
        th.textContent = label;
        th.style.cssText = 'padding: 3px 8px; color: #8b949e; font-weight: 600; text-align: right;';
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);
    }

    // Body
    const tbody = document.createElement('tbody');
    matrix.forEach((row, i) => {
      const tr = document.createElement('tr');
      if (rowLabels[i] !== undefined) {
        const th = document.createElement('th');
        th.textContent = rowLabels[i];
        th.style.cssText = 'padding: 2px 8px; color: #8b949e; font-weight: 600; text-align: left;';
        tr.appendChild(th);
      }
      row.forEach((val, j) => {
        const td = document.createElement('td');
        td.textContent = Number(val).toFixed(precision);
        td.style.cssText = 'padding: 2px 8px; text-align: right;';

        if (heatmap) {
          const t = (val - min) / range;
          // Blue (cold) → White (neutral) → Red (hot)
          const r = Math.round(t * 255);
          const b = Math.round((1 - t) * 255);
          td.style.backgroundColor = `rgba(${r}, ${Math.round(100 - Math.abs(t - 0.5) * 200)}, ${b}, 0.3)`;
          td.style.color = t > 0.5 ? '#ffa198' : '#79c0ff';
        }

        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    container.innerHTML = '';
    container.appendChild(table);
  },

  /**
   * Render a 1D function plot.
   *
   * @param {HTMLElement} container
   * @param {object} spec
   * @param {Array<{fn: string, label: string, color: string}>} spec.functions
   * @param {[number, number]} spec.xRange - [xMin, xMax]
   * @param {string} spec.xLabel
   * @param {string} spec.yLabel
   * @param {string} spec.title
   * @param {number} [spec.samples=500]
   */
  renderFunctionPlot(container, spec) {
    if (typeof echarts === 'undefined') {
      container.textContent = '[ECharts not loaded]';
      return;
    }

    const { functions, xRange, xLabel, yLabel, title, samples = 500 } = spec;
    const [xMin, xMax] = xRange;
    const dx = (xMax - xMin) / samples;

    const series = functions.map(fnSpec => {
      const data = [];
      const fn = new Function('x', `return ${fnSpec.fn}`);

      for (let i = 0; i <= samples; i++) {
        const x = xMin + i * dx;
        try {
          const y = fn(x);
          if (isFinite(y) && !isNaN(y)) {
            data.push([x, y]);
          }
        } catch {
          // skip undefined points
        }
      }

      return {
        name: fnSpec.label,
        type: 'line',
        data,
        smooth: true,
        showSymbol: false,
        lineStyle: { color: fnSpec.color, width: 1.5 },
        sampling: 'lttb'
      };
    });

    const chart = echarts.init(container);
    chart.setOption({
      title: { text: title, left: 'center', textStyle: { color: '#c9d1d9', fontSize: 13 } },
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { color: '#8b949e' } },
      grid: { top: 40, right: 20, bottom: 40, left: 50 },
      xAxis: {
        type: 'value',
        name: xLabel,
        nameTextStyle: { color: '#8b949e' },
        axisLine: { lineStyle: { color: '#30363d' } },
        axisLabel: { color: '#8b949e' },
        splitLine: { lineStyle: { color: '#1a1d24' } }
      },
      yAxis: {
        type: 'value',
        name: yLabel,
        nameTextStyle: { color: '#8b949e' },
        axisLine: { lineStyle: { color: '#30363d' } },
        axisLabel: { color: '#8b949e' },
        splitLine: { lineStyle: { color: '#1a1d24' } }
      },
      series,
      backgroundColor: 'transparent'
    });

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(container);
    return chart;
  },

  /**
   * Render a tensor shape diagram (block representation).
   *
   * @param {HTMLElement} container
   * @param {object} tensor - { name: string, shape: number[], dtype: string }
   */
  renderTensorShape(container, tensor) {
    const { name, shape, dtype } = tensor;
    const totalElements = shape.reduce((a, b) => a * b, 1);

    const el = document.createElement('div');
    el.style.cssText = `
      font-family: 'JetBrains Mono', 'Consolas', monospace;
      padding: 12px;
      background: #111318;
      border: 1px solid #30363d;
      border-radius: 6px;
      margin: 8px 0;
    `;

    // Name & dtype
    const header = document.createElement('div');
    header.style.cssText = 'margin-bottom: 8px;';
    header.innerHTML = `
      <span style="color: #58a6ff; font-weight: 700;">${name}</span>
      <span style="color: #8b949e; margin-left: 12px;">dtype: ${dtype}</span>
      <span style="color: #8b949e; margin-left: 12px;">elements: ${totalElements.toLocaleString()}</span>
    `;
    el.appendChild(header);

    // Shape blocks (visual)
    const blocks = document.createElement('div');
    blocks.style.cssText = `
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    `;

    shape.forEach((dim, i) => {
      const block = document.createElement('div');
      block.style.cssText = `
        background: rgba(88, 166, 255, ${0.15 + (i / shape.length) * 0.3});
        border: 1px solid rgba(88, 166, 255, 0.4);
        border-radius: 4px;
        padding: 8px 16px;
        text-align: center;
        min-width: 48px;
      `;
      block.innerHTML = `
        <div style="font-size: 20px; font-weight: 700; color: #58a6ff;">${dim}</div>
        <div style="font-size: 10px; color: #8b949e;">dim[${i}]</div>
      `;
      blocks.appendChild(block);

      if (i < shape.length - 1) {
        const sep = document.createElement('span');
        sep.textContent = '×';
        sep.style.cssText = 'color: #5c6370; font-size: 18px;';
        blocks.appendChild(sep);
      }
    });

    el.appendChild(blocks);

    // Memory estimate
    const bytesPerElement = dtype.includes('64') ? 8 :
                            dtype.includes('32') ? 4 :
                            dtype.includes('16') ? 2 : 1;
    const totalBytes = totalElements * bytesPerElement;
    const memStr = totalBytes > 1e9 ? `${(totalBytes / 1e9).toFixed(2)} GB` :
                   totalBytes > 1e6 ? `${(totalBytes / 1e6).toFixed(2)} MB` :
                   `${(totalBytes / 1e3).toFixed(2)} KB`;

    const mem = document.createElement('div');
    mem.style.cssText = 'margin-top: 8px; font-size: 10px; color: #5c6370;';
    mem.textContent = `memory: ~${memStr} (${bytesPerElement} bytes/element)`;
    el.appendChild(mem);

    container.innerHTML = '';
    container.appendChild(el);
  }
};

// Expose globally
if (typeof window !== 'undefined') {
  window.Renderer = Renderer;
}
if (typeof globalThis !== 'undefined') {
  globalThis.Renderer = Renderer;
}
