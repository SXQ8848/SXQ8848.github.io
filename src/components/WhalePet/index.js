import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import WhaleArt, { PUPPET } from './WhaleArt';
import PetChat from './PetChat';
import useCompanionLife from './useCompanionLife';
import styles from './styles.module.css';

const STORAGE_KEY = 'sxq-whale-pet-v1';
const EDGE = 12;

function petSize(width, minimized) {
  return minimized ? 48 : width <= 600 ? 128 : 176;
}

function bounds(viewport, minimized) {
  const size = petSize(viewport.width, minimized);
  return {
    minX: EDGE,
    minY: Math.min(76, Math.max(EDGE, viewport.height - size - EDGE)),
    maxX: Math.max(EDGE, viewport.width - size - EDGE),
    maxY: Math.max(EDGE, viewport.height - size - EDGE),
  };
}

function constrain(point, viewport, minimized) {
  const box = bounds(viewport, minimized);
  return {
    x: Math.max(box.minX, Math.min(box.maxX, point.x)),
    y: Math.max(box.minY, Math.min(box.maxY, point.y)),
  };
}

export default function WhalePet({ dock = false }) {
  const [ready, setReady] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [message, setMessage] = useState(null);
  const [happy, setHappy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [landing, setLanding] = useState(false);
  const [paused, setPaused] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [keyboard, setKeyboard] = useState(null);
  const character = useRef(null);
  const drag = useRef(null);
  const pet = useRef(null);
  const holdTimer = useRef(null);
  const suppressClick = useRef(false);
  const reactionTimer = useRef(null);
  const greetingId = useId();
  const life = useCompanionLife({
    active: ready && !dock && !minimized && !paused && !dragging && !landing && !chatOpen,
    pet, drag, viewport, constrain, setPosition, setMessage,
  });
  const pose = dragging ? 'carried' : landing ? 'landing' : life.pose || (happy ? 'greet' : 'rest');

  const release = useCallback((animate) => {
    clearTimeout(holdTimer.current);
    const held = drag.current;
    if (!held) return;
    drag.current = null;
    setDragging(false);
    setLanding(animate && held.lifted);
    if (held.target.hasPointerCapture(held.id)) held.target.releasePointerCapture(held.id);
  }, []);

  useEffect(() => {
    const cancel = () => release(false);
    const onVisibility = () => { if (document.hidden) cancel(); };
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(holdTimer.current);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [release]);

  useEffect(() => {
    if (!landing) return undefined;
    const timer = setTimeout(() => setLanding(false), 420);
    return () => clearTimeout(timer);
  }, [landing]);

  useEffect(() => {
    const screen = { width: window.innerWidth, height: window.innerHeight };
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* Optional preference storage. */ }
    const small = saved?.minimized === true;
    const box = bounds(screen, small);
    const validRatio = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
    const point = validRatio(saved?.x) && validRatio(saved?.y)
      ? { x: EDGE + saved.x * (box.maxX - EDGE), y: box.minY + saved.y * (box.maxY - box.minY) }
      : { x: box.maxX, y: screen.height - petSize(screen.width, small) - 96 };
    setViewport(screen);
    setPosition(constrain(point, screen, small));
    setMinimized(small);
    setReady(true);
    if (!saved && !small) setMessage('嗨，我是 deepseek！点我聊天，按住就能带我走。');
    return () => clearTimeout(reactionTimer.current);
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const resize = () => {
      const screen = { width: window.innerWidth, height: window.innerHeight };
      setViewport(screen);
      setPosition((point) => constrain(point, screen, minimized));
    };
    const visibility = () => setPaused(document.hidden);
    visibility();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [ready, minimized]);

  useEffect(() => {
    const visible = window.visualViewport;
    if (!chatOpen || !visible) return undefined;
    const adjust = () => setKeyboard({ top: visible.offsetTop, height: visible.height });
    adjust();
    visible.addEventListener('resize', adjust);
    visible.addEventListener('scroll', adjust);
    return () => {
      visible.removeEventListener('resize', adjust);
      visible.removeEventListener('scroll', adjust);
      setKeyboard(null);
    };
  }, [chatOpen]);

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setTimeout(() => {
      const box = bounds(viewport, minimized);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          minimized,
          x: (position.x - EDGE) / Math.max(1, box.maxX - EDGE),
          y: (position.y - box.minY) / Math.max(1, box.maxY - box.minY),
        }));
      } catch { /* The pet also works when storage is blocked. */ }
    }, 200);
    return () => clearTimeout(timer);
  }, [ready, minimized, position, viewport]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), message.label ? 13000 : 6500);
    return () => clearTimeout(timer);
  }, [message]);

  const toggleMinimized = () => {
    release(false);
    setChatOpen(false);
    setLanding(false);
    const next = !minimized;
    const delta = petSize(viewport.width, minimized) - petSize(viewport.width, next);
    setPosition((point) => constrain({ x: point.x + delta, y: point.y + delta }, viewport, next));
    setMinimized(next);
    setMessage(next ? null : '我回来啦，继续陪你探索！');
  };

  const closeChat = () => {
    setChatOpen(false);
    character.current?.focus({ preventScroll: true });
  };

  const toggleChat = (event) => {
    if (suppressClick.current && event.detail !== 0) {
      suppressClick.current = false;
      return;
    }
    if (chatOpen) { closeChat(); return; }
    setSuggestion('');
    setMessage(null);
    setChatOpen(true);
    setHappy(true);
    clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setHappy(false), 700);
  };

  const lift = () => {
    const held = drag.current;
    if (!held || held.lifted) return;
    clearTimeout(holdTimer.current);
    held.lifted = true;
    setChatOpen(false);
    suppressClick.current = true;
    setHappy(false);
    const art = held.target.firstElementChild.getBoundingClientRect();
    const scale = Math.min(art.width / PUPPET.width, art.height / PUPPET.height);
    // Match the SVG's xMidYMax alignment, including its empty side margins.
    const neckX = (art.width - PUPPET.width * scale) / 2 + PUPPET.neckX * scale;
    const neckY = art.height - (PUPPET.height - PUPPET.neckY) * scale;
    held.origin = { x: held.x - neckX, y: held.y - neckY };
    setPosition(constrain(held.origin, viewport, false));
    setMessage(null);
    setDragging(true);
  };

  const startDrag = (event) => {
    if (event.button !== 0 || !event.isPrimary || drag.current) return;
    setLanding(false);
    suppressClick.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: position, target: event.currentTarget, lifted: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    holdTimer.current = setTimeout(lift, 180);
  };

  const moveDrag = (event) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.lifted && Math.hypot(dx, dy) < 5) return;
    lift();
    setPosition(constrain({ x: current.origin.x + dx, y: current.origin.y + dy }, viewport, minimized));
  };

  const finishDrag = (event) => {
    if (drag.current?.id !== event.pointerId) return;
    release(event.type === 'pointerup');
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') { setMessage(null); closeChat(); return; }
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 12;
    setPosition((point) => constrain({ x: point.x + direction[0] * step, y: point.y + direction[1] * step }, viewport, minimized));
    setMessage(null);
  };

  if (!ready) return null;
  const height = keyboard?.height ?? viewport.height;
  const top = keyboard?.top ?? 0;
  const normalSize = petSize(viewport.width, minimized);
  const size = chatOpen ? Math.min(normalSize, Math.max(64, height - 280)) : normalSize;
  const y = chatOpen ? Math.max(top + EDGE, Math.min(position.y, top + height - size - 36)) : position.y;
  const width = Math.min(312, viewport.width - EDGE * 2);
  const x = position.x + (normalSize - size) / 2;
  const space = {
    width,
    left: Math.max(EDGE, Math.min(viewport.width - EDGE - width, x + size / 2 - width / 2)) - x,
    above: y - top - EDGE - 8,
    below: top + height - y - size - 32 - EDGE,
  };
  const bubbleWidth = Math.min(224, viewport.width - EDGE * 2);
  const bubbleLeft = Math.max(EDGE, Math.min(viewport.width - EDGE - bubbleWidth, position.x + size / 2 - bubbleWidth / 2)) - position.x;
  const bubbleAbove = position.y >= 192 || position.y > viewport.height - position.y - size;
  const bubbleHeight = (bubbleAbove ? position.y : viewport.height - position.y - size) - EDGE - 10;

  return (
    <aside
      ref={pet}
      data-pose={pose}
      data-facing={life.facing}
      data-chat={chatOpen}
      aria-label="deepseek 桌宠"
      className={`${styles.pet} ${paused ? styles.paused : ''}`}
      style={dock && !chatOpen ? undefined : { left: x, top: y, width: size, height: size }}
      data-docked={dock && !chatOpen}
    >
      {dock && !chatOpen ? (
        <button className={styles.restore} ref={character} onClick={event => {
          if (minimized) toggleMinimized();
          toggleChat(event);
        }} aria-label="和 deepseek 聊天" title="和 deepseek 聊天">
          <WhaleArt still />
        </button>
      ) : minimized ? (
        <button className={styles.restore} onClick={toggleMinimized} aria-label="唤醒 deepseek 桌宠" title="唤醒 deepseek">
          <WhaleArt still />
        </button>
      ) : (
        <>
          {message && !dragging && !chatOpen && (
            <div className={styles.bubble} style={{ width: bubbleWidth, left: bubbleLeft, maxHeight: bubbleHeight, ...(bubbleAbove ? { bottom: size + 10 } : { top: size + 10 }) }}>
              <div className={styles.bubbleHeader}><span>deepseek</span><button onClick={() => setMessage(null)} aria-label="关闭提示">×</button></div>
              <p id={greetingId} role="status" aria-live="polite">{message.text ?? message}</p>
              {message.label && <button type="button" className={styles.invite} onClick={() => {
                setSuggestion(message.draft);
                setMessage(null);
                setChatOpen(true);
              }}>{message.label}</button>}
              <a className={styles.credit} href="https://genderswapai.com/zh-CN/ai-gijinka/deepseek/chibi" target="_blank" rel="noopener noreferrer" title="角色：上善无形 / ZipZipPipe；参考图整理：TreapGoGo">形象来源 · 上善无形 / ZipZipPipe</a>
            </div>
          )}
          <button
            ref={character}
            className={styles.character}
            aria-label="和 deepseek 聊天，可拖动或用方向键移动"
            aria-expanded={chatOpen}
            aria-describedby={message ? greetingId : undefined}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Escape"
            title="点击聊天 · 按住拎起 · 晃动鼠标逗她"
            onClick={toggleChat}
            onKeyDown={onKeyDown}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
          >
            <span className={styles.characterArt}><WhaleArt paused={paused} pose={pose} travel={life.travel} talking={Boolean(message) || happy || speaking} /></span>
            <span className={styles.name} aria-hidden={chatOpen}>deepseek</span>
          </button>
          <button className={styles.minimize} onClick={toggleMinimized} aria-label="收起 deepseek 桌宠" title="收起 deepseek">−</button>
        </>
      )}
      <PetChat onWelcome={setMessage} open={chatOpen} size={size} space={space} onClose={closeChat} onSpeaking={setSpeaking} suggestion={suggestion} />
    </aside>
  );
}
