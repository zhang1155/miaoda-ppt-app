import { useState, useRef, useCallback, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import FabricCanvas from '@/components/FabricCanvas';
import OCRUploadDialog from '@/components/OCRUploadDialog';
import type { PPTData, Slide, SlideElement } from '@/types/types';
import { v4 as uuidv4 } from 'uuid';

interface PPTEditorProps {
  data: PPTData;
  onChange: (data: PPTData) => void;
  onSave: () => void;
  onExport: () => void;
  saving?: boolean;
  exporting?: boolean;
}

const SLIDE_RATIO: Record<string, number> = {
  '16:9':   16 / 9,
  '4:3':    4 / 3,
  '9:16':   9 / 16,
  '1:1':    1,
  '2.35:1': 2.35,
  'custom': 16 / 9, // fallback
};

const SIZE_PRESETS = [
  { label: '16:9',  value: '16:9',  w: 1920, h: 1080 },
  { label: '4:3',   value: '4:3',   w: 1440, h: 1080 },
  { label: '9:16',  value: '9:16',  w: 1080, h: 1920 },
  { label: '1:1',   value: '1:1',   w: 1080, h: 1080 },
];

// ── 缩略图（纯 CSS 渲染） ──────────────────────────────────────────
function SlideThumbnail({ slide, index, isActive, onClick, aspectRatio }: {
  slide: Slide; index: number; isActive: boolean; onClick: () => void; aspectRatio?: string;
}) {
  const ratio = SLIDE_RATIO[aspectRatio ?? '16:9'] ?? (16 / 9);
  const getBg = (bg: string) =>
    bg.startsWith('linear-gradient') || bg.startsWith('radial-gradient')
      ? { background: bg } : { backgroundColor: bg };
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-lg overflow-hidden border-2 transition-all ${
        isActive ? 'border-primary' : 'border-border hover:border-muted-foreground'
      }`}
    >
      <div className="relative w-full" style={{ paddingTop: `${(1 / ratio) * 100}%` }}>
        <div className="absolute inset-0" style={getBg(slide.background || '#0F111A')}>
          {[...slide.elements].sort((a, b) => a.zIndex - b.zIndex).map((el) => (
            <div
              key={el.id}
              className="absolute overflow-hidden"
              style={{
                left: `${el.x}%`, top: `${el.y}%`,
                width: `${el.width}%`, height: `${el.height}%`,
                color: el.fontColor || '#F8F9FA',
                fontSize: `${(el.fontSize || 12) * 0.22}px`,
                fontWeight: el.fontWeight || 'normal',
              }}
            >
              {el.type === 'text' && el.text}
              {el.type === 'image' && el.imageUrl && (
                <img src={el.imageUrl} alt="" className="w-full h-full object-cover" />
              )}
              {el.type === 'video' && (
                <div className="w-full h-full bg-blue-900/30 flex items-center justify-center text-[6px] text-blue-400">🎬</div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="px-2 py-0.5 bg-card flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground">第 {index + 1} 页</span>
      </div>
    </button>
  );
}

// ── 幻灯片尺寸设置面板 ────────────────────────────────────────────
function SlideSizePanel({ data, onChange }: { data: PPTData; onChange: (d: PPTData) => void }) {
  const [customW, setCustomW] = useState(String(data.customWidth || 1920));
  const [customH, setCustomH] = useState(String(data.customHeight || 1080));

  const applyPreset = (preset: typeof SIZE_PRESETS[number]) => {
    onChange({ ...data, aspectRatio: preset.value as PPTData['aspectRatio'], customWidth: preset.w, customHeight: preset.h });
    setCustomW(String(preset.w));
    setCustomH(String(preset.h));
  };

  const applyCustom = () => {
    const w = Math.max(100, Math.min(10000, Number(customW) || 1920));
    const h = Math.max(100, Math.min(10000, Number(customH) || 1080));
    onChange({ ...data, aspectRatio: 'custom', customWidth: w, customHeight: h });
  };

  const currentW = data.customWidth || (data.aspectRatio === '16:9' ? 1920 : data.aspectRatio === '4:3' ? 1440 : 1080);
  const currentH = data.customHeight || (data.aspectRatio === '9:16' ? 1920 : data.aspectRatio === '1:1' ? 1080 : 1080);

  return (
    <div className="p-3 space-y-4">
      <div>
        <p className="text-xs font-medium text-foreground mb-2">预设比例</p>
        <div className="grid grid-cols-2 gap-1.5">
          {SIZE_PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => applyPreset(p)}
              className={`py-2 rounded-lg text-xs font-medium border transition-all ${
                data.aspectRatio === p.value
                  ? 'border-ring bg-accent text-accent-foreground'
                  : 'border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground'
              }`}
            >
              <div>{p.label}</div>
              <div className="text-[10px] opacity-60 mt-0.5">{p.w}×{p.h}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-foreground mb-2">自定义尺寸</p>
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1">
            <Label className="text-[10px] text-muted-foreground">宽 (px)</Label>
            <input
              type="number"
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              placeholder="1920"
              className="w-full h-7 mt-0.5 px-2 text-xs rounded-md bg-secondary border border-border text-foreground focus:border-ring focus:outline-none"
              min={100} max={10000}
            />
          </div>
          <span className="text-muted-foreground text-xs mt-4">×</span>
          <div className="flex-1">
            <Label className="text-[10px] text-muted-foreground">高 (px)</Label>
            <input
              type="number"
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              placeholder="1080"
              className="w-full h-7 mt-0.5 px-2 text-xs rounded-md bg-secondary border border-border text-foreground focus:border-ring focus:outline-none"
              min={100} max={10000}
            />
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="w-full h-7 text-xs border-border"
          onClick={applyCustom}
        >
          应用自定义尺寸
        </Button>
      </div>

      <div className="pt-2 border-t border-border">
        <p className="text-xs text-muted-foreground">当前尺寸</p>
        <p className="text-sm font-medium text-foreground mt-0.5">{currentW} × {currentH} px</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">比例：{data.aspectRatio}</p>
      </div>
    </div>
  );
}

// ── 元素属性面板 ──────────────────────────────────────────────────
function ElementProperties({ element, onChange, onDelete }: {
  element: SlideElement;
  onChange: (updated: SlideElement) => void;
  onDelete: () => void;
}) {
  const update = (patch: Partial<SlideElement>) => onChange({ ...element, ...patch });

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">
          {element.type === 'text' ? '文本' : element.type === 'image' ? '图片' : element.type === 'video' ? '视频' : '元素'}
        </span>
        <button type="button" onClick={onDelete} className="text-xs text-destructive hover:text-destructive/80">删除</button>
      </div>

      {/* 位置尺寸 */}
      <div className="grid grid-cols-2 gap-2">
        {([['X%', 'x'], ['Y%', 'y'], ['W%', 'width'], ['H%', 'height']] as const).map(([label, key]) => (
          <div key={key}>
            <Label className="text-[10px] text-muted-foreground">{label}</Label>
            <Input
              type="number"
              value={Math.round(element[key] as number)}
              onChange={(e) => update({ [key]: Number(e.target.value) })}
              className="h-7 text-xs bg-muted border-border"
              min={0} max={100}
            />
          </div>
        ))}
      </div>

      {/* 旋转角度 */}
      <div>
        <Label className="text-[10px] text-muted-foreground mb-1 block">旋转: {Math.round(element.rotation ?? 0)}°</Label>
        <Slider
          value={[element.rotation ?? 0]}
          onValueChange={([v]) => update({ rotation: v })}
          min={-180} max={180} step={1}
          className="w-full"
        />
      </div>

      {/* 文本属性 */}
      {element.type === 'text' && (
        <>
          <div>
            <Label className="text-[10px] text-muted-foreground">文本内容</Label>
            <textarea
              value={element.text || ''}
              onChange={(e) => update({ text: e.target.value })}
              className="w-full mt-1 text-xs p-2 rounded bg-muted border border-border text-foreground resize-none focus:border-primary focus:outline-none"
              rows={3}
            />
          </div>
          <div>
            <Label className="text-[10px] text-muted-foreground mb-1 block">字体大小: {element.fontSize || 16}px</Label>
            <Slider value={[element.fontSize || 16]} onValueChange={([v]) => update({ fontSize: v })} min={8} max={80} step={1} className="w-full" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-[10px] text-muted-foreground">字体颜色</Label>
              <div className="flex items-center gap-2 mt-1">
                <input type="color" value={element.fontColor || '#F8F9FA'} onChange={(e) => update({ fontColor: e.target.value })} className="w-7 h-7 rounded cursor-pointer border border-border bg-transparent" />
                <span className="text-xs text-muted-foreground">{element.fontColor || '#F8F9FA'}</span>
              </div>
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">对齐</Label>
              <Select value={element.fontAlign || 'left'} onValueChange={(v) => update({ fontAlign: v as 'left' | 'center' | 'right' })}>
                <SelectTrigger className="h-7 mt-1 text-xs bg-muted border-border"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="left" className="text-xs">左</SelectItem>
                  <SelectItem value="center" className="text-xs">中</SelectItem>
                  <SelectItem value="right" className="text-xs">右</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Select value={element.fontWeight || 'normal'} onValueChange={(v) => update({ fontWeight: v as 'normal' | 'bold' })}>
            <SelectTrigger className="h-7 text-xs bg-muted border-border"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="normal" className="text-xs">正常</SelectItem>
              <SelectItem value="bold" className="text-xs">粗体</SelectItem>
            </SelectContent>
          </Select>
        </>
      )}

      {/* 层级 */}
      <div>
        <Label className="text-[10px] text-muted-foreground mb-1 block">层级: {element.zIndex}</Label>
        <Slider value={[element.zIndex]} onValueChange={([v]) => update({ zIndex: v })} min={0} max={20} step={1} className="w-full" />
      </div>
    </div>
  );
}



const PRESET_BACKGROUNDS = [
  '#0F111A', '#111111', '#FFFFFF', '#1E2133',
  '#0A0E1E', 'linear-gradient(135deg, #1a0533, #0F111A, #001533)',
  'linear-gradient(135deg, #001533, #0F111A)',
];

export default function PPTEditor({
  data,
  onChange,
  onSave,
  onExport,
  saving,
  exporting,
}: PPTEditorProps) {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'props' | 'size'>('props');
  const [ocrOpen, setOcrOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [canvasContainerW, setCanvasContainerW] = useState(800);
  // 缩放状态
  const [zoom, setZoom] = useState(0.75);
  const zoomIn = () => setZoom((z) => Math.min(2, z + 0.1));
  const zoomOut = () => setZoom((z) => Math.max(0.3, z - 0.1));
  const zoomReset = () => setZoom(0.75);
  // 拖拽排序状态
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // 观察画布容器宽度变化
  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (w > 0) setCanvasContainerW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeSlide = data.slides[activeSlideIndex] || data.slides[0];

  // 计算画布像素尺寸（保持比例，适配容器）
  const getCanvasDimensions = useCallback(() => {
    let ratio: number;
    if (data.aspectRatio === 'custom' && data.customWidth && data.customHeight) {
      ratio = data.customWidth / data.customHeight;
    } else {
      ratio = SLIDE_RATIO[data.aspectRatio] ?? (16 / 9);
    }
    const maxW = Math.max(200, canvasContainerW - 48);
    const maxH = Math.round(maxW / ratio);
    return { canvasWidth: maxW, canvasHeight: maxH };
  }, [data.aspectRatio, data.customWidth, data.customHeight, canvasContainerW]);

  const { canvasWidth, canvasHeight } = getCanvasDimensions();

  const updateSlide = useCallback((slideId: string, patch: Partial<Slide>) => {
    onChange({
      ...data,
      slides: data.slides.map((s) => s.id === slideId ? { ...s, ...patch } : s),
    });
  }, [data, onChange]);

  const updateElementInSlide = useCallback((slideId: string, elId: string, patch: Partial<SlideElement>) => {
    const slide = data.slides.find((s) => s.id === slideId);
    if (!slide) return;
    updateSlide(slideId, {
      elements: slide.elements.map((e) => e.id === elId ? { ...e, ...patch } : e),
    });
  }, [data, updateSlide]);

  const deleteElement = (slideId: string, elId: string) => {
    const slide = data.slides.find((s) => s.id === slideId);
    if (!slide) return;
    updateSlide(slideId, { elements: slide.elements.filter((e) => e.id !== elId) });
    setSelectedElement(null);
  };

  const addTextElement = () => {
    if (!activeSlide) return;
    const newEl: SlideElement = {
      id: uuidv4(), type: 'text',
      x: 10, y: 40, width: 80, height: 15, zIndex: activeSlide.elements.length + 1,
      text: '双击编辑文本', fontSize: 24, fontColor: '#F8F9FA', fontWeight: 'normal', fontAlign: 'center',
    };
    updateSlide(activeSlide.id, { elements: [...activeSlide.elements, newEl] });
    setSelectedElement(newEl.id);
  };

  const addImageElement = useCallback((imageUrl: string) => {
    if (!activeSlide) return;
    const newEl: SlideElement = {
      id: uuidv4(), type: 'image',
      x: 10, y: 10, width: 80, height: 60, zIndex: activeSlide.elements.length + 1,
      imageUrl,
    };
    updateSlide(activeSlide.id, { elements: [...activeSlide.elements, newEl] });
    setSelectedElement(newEl.id);
  }, [activeSlide, updateSlide]);

  const addVideoElement = useCallback((videoUrl: string) => {
    if (!activeSlide) return;
    const newEl: SlideElement = {
      id: uuidv4(), type: 'video',
      x: 10, y: 10, width: 80, height: 60, zIndex: activeSlide.elements.length + 1,
      videoUrl,
    };
    updateSlide(activeSlide.id, { elements: [...activeSlide.elements, newEl] });
    setSelectedElement(newEl.id);
  }, [activeSlide, updateSlide]);

  // 通过 CustomEvent 接收来自 AIGenerator / AIVideoGenerator 的图片/视频插入请求
  useEffect(() => {
    const handleAddImage = (e: Event) => {
      const url = (e as CustomEvent<string>).detail;
      if (url) addImageElement(url);
    };
    const handleAddVideo = (e: Event) => {
      const url = (e as CustomEvent<string>).detail;
      if (url) addVideoElement(url);
    };
    window.addEventListener('ppt:addImage', handleAddImage);
    window.addEventListener('ppt:addVideo', handleAddVideo);
    return () => {
      window.removeEventListener('ppt:addImage', handleAddImage);
      window.removeEventListener('ppt:addVideo', handleAddVideo);
    };
  }, [addImageElement, addVideoElement]);

  // OCR 识别结果插入当前幻灯片
  const handleOCRInsert = useCallback((elements: SlideElement[], bgImageUrl?: string) => {
    if (!activeSlide) return;
    const newElements = [...activeSlide.elements];
    // 可选：原图作为背景层（zIndex = 0）
    if (bgImageUrl) {
      newElements.push({
        id: uuidv4(), type: 'image',
        x: 0, y: 0, width: 100, height: 100, zIndex: 0,
        imageUrl: bgImageUrl,
      });
    }
    newElements.push(...elements);
    updateSlide(activeSlide.id, { elements: newElements });
    if (elements.length > 0) setSelectedElement(elements[0].id);
  }, [activeSlide, updateSlide]);

  const addNewSlide = () => {
    const newSlide: Slide = { id: uuidv4(), background: '#0F111A', elements: [], order: data.slides.length };
    onChange({ ...data, slides: [...data.slides, newSlide] });
    setActiveSlideIndex(data.slides.length);
    setSelectedElement(null);
  };

  const deleteSlide = (index: number) => {
    if (data.slides.length <= 1) return;
    const newSlides = data.slides.filter((_, i) => i !== index);
    onChange({ ...data, slides: newSlides.map((s, i) => ({ ...s, order: i })) });
    setActiveSlideIndex(Math.min(index, newSlides.length - 1));
    setSelectedElement(null);
  };

  const duplicateSlide = (index: number) => {
    const slide = data.slides[index];
    if (!slide) return;
    const newSlide: Slide = {
      ...JSON.parse(JSON.stringify(slide)),
      id: uuidv4(),
      order: index + 1,
    };
    const newSlides = [
      ...data.slides.slice(0, index + 1),
      newSlide,
      ...data.slides.slice(index + 1),
    ].map((s, i) => ({ ...s, order: i }));
    onChange({ ...data, slides: newSlides });
    setActiveSlideIndex(index + 1);
  };

  const moveSlide = (from: number, to: number) => {
    if (from === to) return;
    const newSlides = [...data.slides];
    const [moved] = newSlides.splice(from, 1);
    newSlides.splice(to, 0, moved);
    onChange({ ...data, slides: newSlides.map((s, i) => ({ ...s, order: i })) });
    setActiveSlideIndex(to);
  };

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+S 保存
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        onSave();
      }
      // Delete/Backspace 删除选中元素
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElement && activeSlide) {
        // 不在输入框中触发
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !(e.target as HTMLElement)?.isContentEditable) {
          deleteElement(activeSlide.id, selectedElement);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSave, selectedElement, activeSlide, deleteElement]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) addImageElement(url);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const selectedEl = activeSlide?.elements.find((e) => e.id === selectedElement);

  // 画布拖拽调整大小（右下角 handle）
  const isResizingCanvas = useRef(false);
  const resizeStartX = useRef(0);
  const resizeStartW = useRef(0);

  const onResizeMouseDown = (e: React.MouseEvent) => {
    isResizingCanvas.current = true;
    resizeStartX.current = e.clientX;
    resizeStartW.current = canvasContainerW;
    e.preventDefault();
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizingCanvas.current) return;
      const delta = e.clientX - resizeStartX.current;
      const newW = Math.max(300, Math.min(1200, resizeStartW.current + delta));
      setCanvasContainerW(newW);
    };
    const onUp = () => { isResizingCanvas.current = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-background border-t border-border">
      {/* ═══ 顶部专业工具栏 ═══ */}
      <div className="h-12 border-b border-border flex items-center px-3 gap-1 shrink-0 overflow-x-auto bg-card/50">
        {/* 工具按钮组 */}
        <button
          type="button"
          onClick={addTextElement}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors shrink-0"
          title="添加文本"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 3.75 9.375v-4.5ZM3.75 14.625c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5a1.125 1.125 0 0 1-1.125-1.125v-4.5ZM13.5 4.875c0-.621.504-1.125 1.125-1.125h4.5c.621 0 1.125.504 1.125 1.125v4.5c0 .621-.504 1.125-1.125 1.125h-4.5A1.125 1.125 0 0 1 13.5 9.375v-4.5Z" />
          </svg>
          文本
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors shrink-0"
          title="添加图片"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
          </svg>
          图片
        </button>
        <div className="w-px h-5 bg-border mx-1 shrink-0" />

        {/* 图转可编辑 */}
        <button
          type="button"
          onClick={() => setOcrOpen(true)}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 transition-colors shrink-0"
          title="上传图片，AI 识别文字生成可编辑文本框"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
          </svg>
          图转可编辑
        </button>
        <div className="w-px h-5 bg-border mx-1 shrink-0" />

        {/* 背景按钮 */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors shrink-0"
            >
              <span className="w-3.5 h-3.5 rounded border border-border/50 shrink-0"
                style={{ background: activeSlide?.background.startsWith('linear') ? 'linear-gradient(135deg,#00e5ff,#7b61ff)' : activeSlide?.background || '#0F111A' }} />
              背景
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-56 bg-card border-border p-3">
            <p className="text-xs text-muted-foreground mb-2 font-medium">背景颜色 / 渐变</p>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {PRESET_BACKGROUNDS.map((bg, i) => (
                <button key={i} type="button" onClick={() => updateSlide(activeSlide.id, { background: bg })}
                  className={`w-8 h-8 rounded border-2 transition-all ${activeSlide?.background === bg ? 'border-primary' : 'border-border'}`}
                  style={{ background: bg }} title={bg} />
              ))}
            </div>
            <p className="text-xs text-muted-foreground mb-1">自定义颜色</p>
            <div className="flex items-center gap-2">
              <input type="color"
                value={activeSlide?.background?.startsWith('#') ? activeSlide.background : '#0F111A'}
                onChange={(e) => updateSlide(activeSlide.id, { background: e.target.value })}
                className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent" />
              <Input
                value={activeSlide?.background?.startsWith('#') ? activeSlide.background : ''}
                onChange={(e) => updateSlide(activeSlide.id, { background: e.target.value })}
                placeholder="#0F111A" className="h-7 text-xs bg-muted border-border" />
            </div>
          </PopoverContent>
        </Popover>

        <div className="flex-1" />

        {/* 缩放控件 */}
        <div className="flex items-center gap-1 shrink-0 mr-2">
          <button type="button" onClick={zoomOut}
            className="w-7 h-7 flex items-center justify-center rounded text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors"
            title="缩小">−</button>
          <button type="button" onClick={zoomReset}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground font-mono transition-colors"
            title="重置缩放">{Math.round(zoom * 100)}%</button>
          <button type="button" onClick={zoomIn}
            className="w-7 h-7 flex items-center justify-center rounded text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors"
            title="放大">+</button>
        </div>

        {/* 新增幻灯片 */}
        <button type="button" onClick={addNewSlide}
          className="flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 transition-colors shrink-0">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          新增
        </button>
        <div className="w-px h-5 bg-border mx-1 shrink-0" />

        {/* 保存/导出 */}
        <button type="button" onClick={onSave} disabled={saving}
          className="flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors shrink-0 disabled:opacity-40">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          {saving ? '保存中...' : '保存'}
        </button>
        <button type="button" onClick={onExport} disabled={exporting}
          className="flex items-center gap-1 h-8 px-4 rounded-lg text-xs font-semibold bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:from-blue-500 hover:to-violet-500 transition-all shrink-0 disabled:opacity-50">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          {exporting ? '导出中...' : '导出 PPTX'}
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
      </div>

      {/* ═══ 主体区域 ═══ */}
      <div className="flex flex-1 min-h-0">
        {/* 左侧：幻灯片缩略图 */}
        <div className="w-40 shrink-0 border-r border-border flex flex-col bg-card/30">
          <div className="px-3 py-2.5 border-b border-border flex items-center justify-between shrink-0">
            <span className="text-xs text-muted-foreground font-medium">幻灯片</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
            {[...data.slides].sort((a, b) => a.order - b.order).map((slide, idx) => (
              <div key={slide.id} className="relative group">
                <div
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveSlide(dragIndex, idx);
                      setDragIndex(idx);
                    }
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`${dragIndex === idx ? 'opacity-50' : ''} transition-opacity`}
                >
                  <SlideThumbnail
                    slide={slide} index={idx} isActive={idx === activeSlideIndex}
                    aspectRatio={data.aspectRatio}
                    onClick={() => { setActiveSlideIndex(idx); setSelectedElement(null); }}
                  />
                </div>
                {data.slides.length > 1 && (
                  <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button type="button" onClick={() => duplicateSlide(idx)}
                      className="w-4 h-4 rounded-full bg-primary/80 text-white text-[9px] flex items-center justify-center hover:bg-primary"
                      title="复制幻灯片">⧉</button>
                    <button type="button" onClick={() => deleteSlide(idx)}
                      className="w-4 h-4 rounded-full bg-destructive/80 text-white text-[10px] flex items-center justify-center hover:bg-destructive"
                      title="删除">×</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 中间：画布区 */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 flex items-center justify-center bg-[#0a0a0f] overflow-auto" ref={canvasContainerRef}>
            <div className="relative inline-block" style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}>
              {activeSlide && (
                <div
                  className="rounded-lg overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.5)]"
                  style={{ width: canvasWidth, height: canvasHeight }}
                >
                  <FabricCanvas
                    key={`${activeSlide.id}-${canvasWidth}-${canvasHeight}`}
                    slide={activeSlide}
                    canvasWidth={canvasWidth}
                    canvasHeight={canvasHeight}
                    selectedId={selectedElement}
                    onSelectElement={setSelectedElement}
                    onUpdateElement={(elId, patch) => updateElementInSlide(activeSlide.id, elId, patch)}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 右侧：属性面板 */}
        <div className="w-56 shrink-0 border-l border-border flex flex-col bg-card/30">
          <div className="flex border-b border-border shrink-0">
            {(['props', 'size'] as const).map((tab) => (
              <button key={tab} type="button" onClick={() => setRightTab(tab)}
                className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                  rightTab === tab ? 'text-foreground border-b-2 border-ring -mb-px' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'props' ? '元素属性' : '尺寸设置'}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto">
            {rightTab === 'props' ? (
              selectedEl ? (
                <ElementProperties
                  element={selectedEl}
                  onChange={(updated) => updateElementInSlide(activeSlide.id, selectedEl.id, updated)}
                  onDelete={() => deleteElement(activeSlide.id, selectedEl.id)}
                />
              ) : (
                <div className="p-4 text-xs text-muted-foreground space-y-3">
                  <p>点击画布中的元素以编辑属性</p>
                  <div className="pt-3 border-t border-border space-y-1.5">
                    <p className="font-medium text-foreground">幻灯片信息</p>
                    <p>第 {activeSlideIndex + 1} / {data.slides.length} 页</p>
                    <p>元素：{activeSlide?.elements.length || 0} 个</p>
                  </div>
                </div>
              )
            ) : (
              <SlideSizePanel data={data} onChange={onChange} />
            )}
          </div>
        </div>
      </div>

      {/* ═══ 底部状态栏 ═══ */}
      <div className="h-7 border-t border-border flex items-center px-3 gap-3 shrink-0 bg-card/50">
        <span className="text-[10px] text-muted-foreground font-mono">
          第 {activeSlideIndex + 1} / {data.slides.length} 页
        </span>
        <span className="text-[10px] text-muted-foreground font-mono">
          {canvasWidth} × {canvasHeight} px
        </span>
        <div className="flex-1" />
        <span className="text-[10px] text-muted-foreground">
          缩放 {Math.round(zoom * 100)}%
        </span>
        <span className={`text-[10px] ${saving ? 'text-yellow-400' : 'text-green-500'}`}>
          ● {saving ? '保存中...' : '已保存'}
        </span>
      </div>

      {/* OCR 图片转可编辑对话框 */}
      <OCRUploadDialog
        open={ocrOpen}
        onClose={() => setOcrOpen(false)}
        onInsert={handleOCRInsert}
        existingCount={activeSlide?.elements.length || 0}
      />
    </div>
  );
}

