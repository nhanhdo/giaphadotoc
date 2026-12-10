import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as d3 from 'd3';
import { ancestorsOf, buildHierarchy, nodeIdFor } from '../lib/treeModel.js';
import {
  FONT, GAP_Y, NODE_H, NODE_W, SERIF, bounds, drawCard, drawGenerationBands, generationRows, layout, linkPath, styleLink, visibleLinks, visibleNodes,
} from '../lib/treeRender.js';

const DURATION = 450;
const MAP_WIDTH = 160;
const MAP_HEIGHT = 90;
const MIN_FLOW_PERIOD = 10;
const FLOW_SPEED_MULTIPLIER = 6;

/**
 * Cây gia phả tương tác (D3): zoom/pan, thu gọn/mở rộng nhánh, highlight, focus.
 * React quản lý state; D3 quản lý DOM bên trong <svg>.
 */
const FamilyTree = forwardRef(function FamilyTree(
  { index, collapsed, rootId, maxGeneration, selectedId, highlightId, pathIds, dimGeneration, onSelect, onToggle, onJumpToSpouse, showMap },
  ref,
) {
  const svgRef = useRef(null);
  const gRef = useRef(null);
  const zoomRef = useRef(null);
  const mapContent = useRef(null);
  const mapWindow = useRef(null);
  const mapProjection = useRef(d3.zoomIdentity);
  const posRef = useRef(new Map()); // vị trí lần render trước (để animate)
  const rootRef = useRef(null);
  const firstRender = useRef(true);
  const cb = useRef({});
  cb.current = { onSelect, onToggle, onJumpToSpouse };

  const rowsRef = useRef([]);
  const labelsRef = useRef(null);

  /** Nhãn "Đời X" bám mép trái màn hình (toạ độ màn hình, không bị scale) */
  const updateLabels = (t) => {
    if (!labelsRef.current) return;
    const h = svgRef.current?.clientHeight ?? 0;
    const sel = labelsRef.current
      .selectAll('g.gen-label')
      .data(rowsRef.current, (r) => r.generation)
      .join((enter) => {
        const lg = enter.append('g').attr('class', 'gen-label');
        lg.append('rect').attr('x', 0).attr('y', -22).attr('width', 46).attr('height', 44).attr('rx', 10).attr('fill', '#a5621f')
          .attr('stroke', '#efcd85').attr('stroke-width', 1);
        lg.append('text').attr('x', 23).attr('y', -6).attr('text-anchor', 'middle').attr('font-family', FONT).attr('font-size', 8.5)
          .attr('letter-spacing', 1.4).attr('fill', '#fdf3de').text('ĐỜI');
        lg.append('text').attr('class', 'gen-num').attr('x', 23).attr('y', 15).attr('text-anchor', 'middle').attr('font-family', SERIF)
          .attr('font-size', 17).attr('font-weight', 700).attr('fill', '#fff');
        return lg;
      });
    sel.select('.gen-num').text((r) => r.generation);
    // Khi zoom nhỏ, khoảng cách giữa các đời hẹp hơn nhãn -> thu nhỏ nhãn, nếu vẫn chật thì hiện cách quãng
    // Màn hình hẹp (điện thoại): cột Đời gọn hơn
    const rail = railWidth();
    const base = rail < 64 ? 0.72 : 1;
    const spacing = (NODE_H + GAP_Y) * t.k;
    const s = Math.max(0.5, Math.min(1, spacing / 56)) * base;
    const step = Math.max(1, Math.ceil((44 * s + 6) / Math.max(spacing, 1)));
    d3.select(svgRef.current).select('.gen-rail rect').attr('width', rail);
    d3.select(svgRef.current).select('.gen-rail line').attr('x1', rail).attr('x2', rail);
    sel
      .attr('transform', (r) => `translate(${(rail - 46 * s) / 2},${t.applyY(r.y)}) scale(${s})`)
      .attr('opacity', (r, i) => {
        const y = t.applyY(r.y);
        if (y < 24 || y > h - 24) return 0;
        return i % step === 0 ? 1 : 0;
      });
  };

  const railWidth = () => ((svgRef.current?.clientWidth ?? 1000) < 640 ? 44 : 64);

  const updateMapWindow = (transform) => {
    const { clientWidth, clientHeight } = svgRef.current;
    const projection = mapProjection.current;
    const [left, top] = projection.apply(transform.invert([railWidth(), 0]));
    const [right, bottom] = projection.apply(transform.invert([clientWidth, clientHeight]));
    const x = Math.max(1, left);
    const y = Math.max(1, top);
    const width = Math.min(MAP_WIDTH - 1, right) - x;
    const height = Math.min(MAP_HEIGHT - 1, bottom) - y;
    d3.select(mapWindow.current)
      .attr('display', width > 0 && height > 0 ? null : 'none')
      .attr('x', x)
      .attr('y', y)
      .attr('width', Math.max(0, width))
      .attr('height', Math.max(0, height));
  };

  // ---- Khởi tạo zoom/pan một lần ----
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const g = svg.append('g').attr('class', 'viewport');
    g.append('g').attr('class', 'bands');
    g.append('g').attr('class', 'links');
    g.append('g').attr('class', 'nodes');
    // Cột "Đời" cố định bên trái (toạ độ màn hình): cây cuộn bên dưới
    const rail = svg.append('g').attr('class', 'gen-rail').style('pointer-events', 'none');
    rail.append('rect').attr('width', 64).attr('height', '100%').attr('fill', '#faf6ee').attr('opacity', 0.94);
    rail.append('line').attr('x1', 64).attr('x2', 64).attr('y1', 0).attr('y2', '100%').attr('stroke', '#e2c97a').attr('stroke-opacity', 0.6);
    labelsRef.current = svg.append('g').attr('class', 'gen-labels');
    gRef.current = g;
    const onZoom = (t) => {
      g.attr('transform', t);
      svg.classed('zoom-far', t.k < 0.5);
      updateLabels(t);
      updateMapWindow(t);
    };
    const zoom = d3
      .zoom()
      .scaleExtent([0.04, 2.5])
      .on('zoom', (e) => onZoom(e.transform));
    svg.call(zoom).on('dblclick.zoom', null);
    onZoom(d3.zoomTransform(svg.node())); // giữ transform khi effect chạy lại (StrictMode/HMR)
    zoomRef.current = zoom;
    // Xoay màn hình / đổi kích thước: cập nhật lại cột Đời
    const ro = new ResizeObserver(() => onZoom(d3.zoomTransform(svg.node())));
    ro.observe(svg.node());
    return () => {
      ro.disconnect();
      svg.interrupt().on('.zoom', null);
      svg.selectAll('*').remove();
    };
  }, []);

  const viewport = () => {
    const r = svgRef.current.getBoundingClientRect();
    return { w: r.width, h: r.height };
  };

  const fit = (duration = DURATION) => {
    if (!rootRef.current) return;
    const b = bounds(visibleNodes(rootRef.current));
    const { w, h } = viewport();
    const k = Math.min(1, 0.92 * Math.min(w / b.w, h / b.h));
    const t = d3.zoomIdentity.translate(w / 2 - k * (b.x0 + b.w / 2), h / 2 - k * (b.y0 + b.h / 2)).scale(k);
    d3.select(svgRef.current).transition().duration(duration).call(zoomRef.current.transform, t);
  };

  const focus = (id, { keepScale = false, rightInset = 0 } = {}) => {
    const p = posRef.current.get(id);
    const { w, h } = viewport();
    if (!p || !w || !h) return false;

    const left = railWidth();
    // Trên màn hình nhỏ, bảng chi tiết có thể che toàn bộ cây.
    // Khi đó căn giữa vùng cây để thẻ hiện rõ lúc đóng bảng.
    const right = w - rightInset > left + 48 ? w - rightInset : w;
    const svg = d3.select(svgRef.current);
    const currentScale = d3.zoomTransform(svg.node()).k;
    const [minScale] = zoomRef.current.scaleExtent();
    const scale = Math.max(minScale, Math.min(
      keepScale ? currentScale : 1.05,
      (right - left) / (NODE_W + 30),
      h / (NODE_H + 30),
    ));
    const t = d3.zoomIdentity.translate((left + right) / 2 - p.x * scale, h / 2 - p.y * scale).scale(scale);
    const zoom = zoomRef.current;
    svg.interrupt();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) svg.call(zoom.transform, t);
    else svg.transition().duration(keepScale ? DURATION : 800).call(zoom.transform, t);
    return true;
  };

  useImperativeHandle(ref, () => ({
    fit,
    focus,
    zoomBy: (f) => d3.select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy, f),
    hasNode: (id) => posRef.current.has(id),
  }));

  // ---- Render / cập nhật bố cục ----
  useEffect(() => {
    if (!index || !gRef.current) return;
    const root = layout(buildHierarchy(index, { rootId, collapsed, maxGeneration }));
    rootRef.current = root;
    const prev = posRef.current;
    const nodes = visibleNodes(root);
    // Budget travel time by path length so long links never race to meet a fixed phase.
    const arrivals = new Map();
    const stagger = Math.min(0.68, 6 / Math.max(1, nodes.length)) / FLOW_SPEED_MULTIPLIER;
    let lastArrival = 0;
    for (const node of nodes) {
      const parent = node.parent;
      const fromRoot = parent && (!parent.parent || parent.parent.data.virtual);
      const distance = parent ? Math.abs(node.x - parent.x) + GAP_Y : 0;
      const travel = (fromRoot ? Math.max(1.8, distance / 100) : Math.max(0.85, distance / 180)) / FLOW_SPEED_MULTIPLIER;
      const arrival = parent && !parent.data.virtual
        ? Math.max(lastArrival + stagger, arrivals.get(parent.data.id) + travel)
        : lastArrival + stagger;
      arrivals.set(node.data.id, arrival);
      lastArrival = arrival;
    }
    const flowPeriod = Math.max(MIN_FLOW_PERIOD / FLOW_SPEED_MULTIPLIER, lastArrival + 1.3 / FLOW_SPEED_MULTIPLIER);
    const links = visibleLinks(root);
    const b = bounds(nodes);
    const mapScale = Math.min((MAP_WIDTH - 12) / b.w, (MAP_HEIGHT - 12) / b.h);
    mapProjection.current = d3.zoomIdentity
      .translate(MAP_WIDTH / 2 - (b.x0 + b.w / 2) * mapScale, MAP_HEIGHT / 2 - (b.y0 + b.h / 2) * mapScale)
      .scale(mapScale);
    const overview = d3.select(mapContent.current).attr('transform', mapProjection.current);
    overview.select('.map-links').attr('d', links.map((l) => linkPath(l.source, l.target)).join(''));
    overview.select('.map-nodes').attr('d', nodes.map(({ x, y }) =>
      `M${x - NODE_W / 2},${y - NODE_H / 2}h${NODE_W}v${NODE_H}h-${NODE_W}Z`,
    ).join(''));
    updateMapWindow(d3.zoomTransform(svgRef.current));
    const g = gRef.current.style('--tree-flow-period', `${flowPeriod}s`);
    const t = g.transition().duration(DURATION);

    // Dải nền theo đời + nhãn đời
    rowsRef.current = generationRows(nodes);
    drawGenerationBands(g.select('.bands'), rowsRef.current, b);
    updateLabels(d3.zoomTransform(svgRef.current));

    // Lần đầu mở: cây "mọc" dần từ thủy tổ xuống từng đời
    const grow = g.select('.nodes').selectAll('g.tree-node').empty();
    const delay = (d) => (grow ? Math.min(d.depth, 12) * 130 : 0);
    const dur = grow ? 650 : DURATION;

    // vị trí xuất phát của nút mới: vị trí cũ của tổ tiên gần nhất đã hiển thị (lần đầu: vị trí cha)
    const origin = (d) => {
      if (!grow) for (let a = d.parent; a; a = a.parent) if (prev.has(a.data.id)) return prev.get(a.data.id);
      if (grow && d.parent && !d.parent.data.virtual) return { x: d.parent.x, y: d.parent.y };
      return { x: d.x, y: d.y };
    };
    // vị trí đích của nút bị ẩn: vị trí mới của tổ tiên gần nhất còn hiển thị
    const next = new Map(nodes.map((d) => [d.data.id, d]));
    const target = (d) => {
      for (let a = d.parent; a; a = a.parent) if (next.has(a.data.id)) return next.get(a.data.id);
      return { x: 0, y: 0 };
    };

    // Keep the light trail on the same geometry as the interactive link.
    const connections = g.select('.links')
      .selectAll('g.tree-connection')
      .data(links, (l) => l.target.data.id)
      .join(
        (enter) => {
          const groups = enter.append('g').attr('class', 'tree-connection');
          groups.append('path').attr('class', 'tree-link');
          groups.append('path').attr('class', 'tree-link-flow').attr('pathLength', 100).attr('aria-hidden', 'true');
          groups.selectAll('path')
            .attr('d', (l) => {
              const o = origin(l.target);
              return linkPath(o, o);
            })
            .transition(t).delay((l) => delay(l.target)).duration(dur).ease(d3.easeCubicOut)
            .attr('d', (l) => linkPath(l.source, l.target));
          return groups;
        },
        (update) => {
          // Cards are rebuilt below. Restart surviving trails in the same render.
          update.select('.tree-link-flow').each(function () {
            this.replaceWith(this.cloneNode());
          });
          update.selectAll('path').data((link) => [link, link])
            .transition(t).attr('d', (l) => linkPath(l.source, l.target));
          return update;
        },
        (exit) => {
          const shrink = exit.transition(t);
          shrink.selectAll('path').attr('d', (l) => {
            const p = target(l.target);
            return linkPath(p, p);
          });
          shrink.remove();
        },
      );
    styleLink(connections.select('.tree-link'));
    connections.select('.tree-link-flow')
      .classed('adopted', (l) => l.target.data.member?.lineageLinkType === 'adopted')
      .classed('flow-female', (l) => l.target.data.member.gender === 'female')
      .style('--flow-start', (l) => `${arrivals.get(l.source.data.id) / flowPeriod * 100}%`)
      .style('--flow-end', (l) => `${arrivals.get(l.target.data.id) / flowPeriod * 100}%`);

    // Nodes
    const cards = g.select('.nodes')
      .selectAll('g.tree-node')
      .data(nodes, (d) => d.data.id)
      .join(
        (enter) =>
          enter
            .append('g')
            .attr('class', 'tree-node')
            .attr('data-id', (d) => d.data.id)
            .attr('opacity', 0)
            .attr('transform', (d) => {
              const o = origin(d);
              return `translate(${o.x},${o.y})`;
            })
            .on('click', (e, d) => {
              if (e.defaultPrevented) return;
              const btn = e.target.closest('.toggle-btn');
              if (btn) cb.current.onToggle?.(d.data.id);
              else cb.current.onSelect?.(d.data.id);
            })
            .call((s) =>
              s
                .transition(t)
                .delay(delay)
                .duration(dur)
                .ease(grow ? d3.easeBackOut.overshoot(0.9) : d3.easeCubicInOut)
                .attr('opacity', 1)
                .attr('transform', (d) => `translate(${d.x},${d.y})`),
            ),
        (update) => update.call((s) => s.transition(t).attr('opacity', 1).attr('transform', (d) => `translate(${d.x},${d.y})`)),
        (exit) =>
          exit.call((s) =>
            s
              .transition(t)
              .attr('opacity', 0)
              .attr('transform', (d) => {
                const p = target(d);
                return `translate(${p.x},${p.y})`;
              })
              .remove(),
          ),
      )
      .each(function (d) {
        // vẽ lại nội dung thẻ (dữ liệu có thể đã thay đổi sau khi sửa)
        const sel = d3.select(this);
        sel.selectAll('*').remove();
        drawCard(sel, d, { interactive: true });
        const spouse = d.data.spouses.find(({ member }) => member.isLineage)?.member;
        if (!spouse) return;
        const label = `Xem ${spouse.fullName} ở nhánh của họ`;
        const jump = (event) => {
          event.preventDefault();
          event.stopPropagation();
          cb.current.onJumpToSpouse?.(spouse.id);
        };
        const link = sel.append('g')
          .attr('class', 'spouse-jump')
          .attr('transform', `translate(${NODE_W / 2},0)`)
          .attr('tabindex', 0)
          .attr('role', 'button')
          .attr('aria-label', label)
          .on('click', jump)
          .on('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') jump(event);
          });
        link.append('title').text(label);
        link.append('circle').attr('r', 13);
        link.append('path').attr('d', 'M-4,4 L4,-4 M-3,-4 H4 V3');
      });

    const pulseEnd = Math.min(0.65, stagger * 0.92) / flowPeriod * 100;
    const arrivalDelay = (node) => `${arrivals.get(node.data.id)}s`;
    const cardGlowEnd = 0.85 / flowPeriod * 100;
    cards.select('.card-bg')
      .style('--arrival-delay', arrivalDelay)
      .style('--card-glow-peak', `${cardGlowEnd * 0.2}%`)
      .style('--card-glow-end', `${cardGlowEnd}%`);
    cards.select('.toggle-btn')
      .style('--arrival-delay', arrivalDelay)
      .style('--toggle-glow-first', `${pulseEnd * 0.18}%`)
      .style('--toggle-glow-gap', `${pulseEnd * 0.46}%`)
      .style('--toggle-glow-second', `${pulseEnd * 0.68}%`)
      .style('--toggle-glow-end', `${pulseEnd}%`);

    posRef.current = new Map(nodes.map((d) => [d.data.id, { x: d.x, y: d.y }]));

    if (firstRender.current && nodes.length) {
      firstRender.current = false;
      // Mở đầu: hiện đỉnh cây ở giữa phía trên
      const { w } = viewport();
      const top = nodes[0];
      const k = w < 640 ? 0.62 : 0.9;
      d3.select(svgRef.current).call(zoomRef.current.transform, d3.zoomIdentity.translate(w / 2 - top.x * k, 92 + (NODE_H / 2) * k).scale(k));
    }
  }, [index, collapsed, rootId, maxGeneration]);

  // ---- Trạng thái hiển thị (không cần dựng lại bố cục) ----
  useEffect(() => {
    if (!gRef.current) return;
    const selectedNode = selectedId == null ? null : nodeIdFor(index, selectedId);
    const onPath = new Set(pathIds ?? (selectedNode == null ? [] : [selectedNode, ...ancestorsOf(index, selectedNode)]));
    const g = gRef.current;
    g.selectAll('g.tree-node')
      .classed('selected', (d) => d.data.id === selectedNode)
      .classed('highlight', (d) => d.data.id === highlightId)
      .classed('on-path', (d) => onPath.has(d.data.id) || d.data.spouses?.some((s) => !s.member.isLineage && onPath.has(s.member.id)))
      .classed('dimmed', (d) => dimGeneration != null && d.data.member.generation !== dimGeneration && !onPath.has(d.data.id));
    g.selectAll('.tree-link, .tree-link-flow')
      .classed('on-path', (l) => onPath.has(l.source.data.id) && onPath.has(l.target.data.id))
      .classed('dimmed', (l) => dimGeneration != null && l.target.data.member.generation !== dimGeneration
        && !(onPath.has(l.source.data.id) && onPath.has(l.target.data.id)));
    d3.select(mapContent.current).select('.map-links-on-path').attr('d', rootRef.current
      ? visibleLinks(rootRef.current)
        .filter((l) => onPath.has(l.source.data.id) && onPath.has(l.target.data.id))
        .map((l) => linkPath(l.source, l.target)).join('')
      : '');
  });

  const navigateMap = (event) => {
    const svg = d3.select(svgRef.current);
    const zoom = zoomRef.current;
    if (!zoom) return;
    const transform = d3.zoomTransform(svg.node());
    const { w, h } = viewport();
    if (event.type === 'keydown') {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!step) return;
      event.preventDefault();
      svg.interrupt().call(zoom.translateBy, -step[0] * w / (4 * transform.k), -step[1] * h / (4 * transform.k));
      return;
    }
    const [x, y] = mapProjection.current.invert(d3.pointer(event.nativeEvent, event.currentTarget));
    svg.interrupt().call(zoom.translateTo, x, y, [(w + railWidth()) / 2, h / 2]);
  };

  return (
    <>
      <svg ref={svgRef} className="tree-svg h-full w-full select-none" role="img" aria-label="Cây gia phả" />
      <div id="tree-overview" hidden={!showMap} className="glass absolute bottom-3 left-[52px] z-20 rounded-xl p-1.5 sm:left-[76px] lg:bottom-17">
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="h-[72px] w-32 cursor-crosshair rounded-lg bg-paper sm:h-[90px] sm:w-40"
          tabIndex={0}
          role="group"
          aria-label="Bản đồ cây gia phả. Dùng các phím mũi tên để di chuyển vùng nhìn."
          onClick={navigateMap}
          onKeyDown={navigateMap}
        >
          <g ref={mapContent} aria-hidden="true" fill="none">
            <path className="map-links stroke-[#927b5f]" vectorEffect="non-scaling-stroke" />
            <path className="map-links-on-path stroke-[#276746]" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path className="map-nodes fill-lacquer-600" />
          </g>
          <rect ref={mapWindow} className="fill-lacquer-600/10 stroke-lacquer-800" strokeWidth="1.5" aria-hidden="true" />
        </svg>
      </div>
    </>
  );
});

export default FamilyTree;
