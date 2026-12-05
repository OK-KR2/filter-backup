// ==UserScript==
// @name         [통합] 내 전용 웹사이트 편의성 & 광고 차단팩
// @namespace    http://tampermonkey.net/
// @version      4.6
// @description  1.나무위키 광고차단 | 2.툰코(서브도메인 대응) 스크롤메뉴·배너제거 | 3.유튜브 PiP·백그라운드 연속재생(rAF우회/0:00돌파)·최고화질 | 4.디시 스텔스·IP/반고닉·핀셋차단 | 5.블로그·티스토리 복사해제
//
// --- [1. 나무위키 주소 규칙] ---
// @match        *://namu.wiki/*
//
// --- [2. 툰코 주소 규칙 (001.toonkor.net 등 모든 서브도메인·국가도메인 대응)] ---
// @match        *://*.toonkor.net/*
// @match        *://toonkor.net/*
// @match        *://*.toonkor.org/*
// @match        *://toonkor.org/*
// @match        *://*.toonkor.com/*
// @match        *://toonkor.com/*
// @include      /^https?:\/\/([a-z0-9-]+\.)*toonkor[0-9a-z-]*\.[a-z.]+\/.*$/i
//
// --- [3. 유튜브 주소 규칙] ---
// @match        *://*.youtube.com/*
//
// --- [4. 디시인사이드 주소 규칙] ---
// @match        *://m.dcinside.com/*
//
// --- [5. 복사 해제(네이버 블로그 & 티스토리) 주소 규칙] ---
// @match        *://blog.naver.com/*
// @match        *://*.blog.naver.com/*
// @match        *://*.tistory.com/*
// --- [6. 스포티파이 웹 플레이어 주소 규칙] ---
// @match        *://open.spotify.com/*
//
// --- [공통 실행 시점 및 권한 (모든 스크립트 앱 100% 호환)] ---
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // =========================================================================
    // 🎛️ [통합 관리 스위치] 특정 기능만 잠시 끄려면 true를 false로 바꾸세요.
    // =========================================================================
    const ENABLE_MODULES = {
        namuwiki:     true, // 모듈 1: 나무위키 파워링크(위장 목차) 제거
        toonkor:      true, // 모듈 2: 툰코 뷰어 스크롤 메뉴 + 도박 배너/팝업 제거
        youtube:      true, // 모듈 3: 유튜브 백그라운드 연속재생(3곡 멈춤 해결) + 최고화질 + 반투명 PiP
        dcinside:     true, // 모듈 4: 디시 스텔스 + IP/반고닉 식별 + 갤로그 ID 핀셋 차단 관리
        copyUnlocker: true,  // 모듈 5: 네이버 블로그 & 티스토리 복사 방지 해제 (무소음)
        spotify:      true  // 모듈 6: 스포티파이 광고 위장/음소거 + iOS 백그라운드 연속재생
    };
    // =========================================================================

    const currentHost = window.location.hostname;

    // [유틸리티 1] @run-at document-end 시점 구현 함수
    function runAtDocumentEnd(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    // [유틸리티 2] @run-at document-idle 시점 구현 함수
    function runAtDocumentIdle(callback) {
        if (document.readyState === 'complete') {
            setTimeout(callback, 1);
        } else {
            window.addEventListener('load', () => setTimeout(callback, 1), { once: true });
        }
    }



    // =========================================================================
    // 📦 [모듈 1] NamuWiki Powerlink Kill (Fake TOC) v8.2
    // - 작동 조건: namu.wiki 접속 시
    // =========================================================================
    if (ENABLE_MODULES.namuwiki && currentHost.includes('namu.wiki')) {
        (function() {
            const style = document.createElement('style');
            style.textContent = `
                iframe:not([src*="youtube"]):not([src*="vimeo"]) {
                    display: none !important;
                    width: 0 !important; height: 0 !important;
                    pointer-events: none !important;
                }
            `;
            if (document.documentElement) document.documentElement.appendChild(style);

            const nuke = (el) => {
                let parent = el;
                let adBox = null;
                let depth = 0;

                while (parent && depth < 7) {
                    const tag = parent.tagName ? parent.tagName.toUpperCase() : '';
                    if (tag === 'ARTICLE' || tag === 'MAIN' || tag === 'BODY' || parent.id === 'app') break;
                    if (parent.className && typeof parent.className === 'string' && parent.className.includes('wiki-inner-content')) break;

                    let textLen = parent.textContent ? parent.textContent.replace(/\s+/g, '').length : 0;
                    if (textLen > 500) break;

                    adBox = parent;
                    parent = parent.parentElement;
                    depth++;
                }

                if (adBox && adBox.innerHTML !== '') {
                    adBox.innerHTML = '';
                    adBox.style.setProperty('display', 'none', 'important');
                    adBox.style.setProperty('height', '0', 'important');
                    adBox.style.setProperty('margin', '0', 'important');
                    adBox.style.setProperty('padding', '0', 'important');
                }
            };

            let scanScheduled = false;
            const scan = () => {
                scanScheduled = false;

                document.querySelectorAll('a[href^="#s-"]').forEach(a => {
                    const text = a.textContent.trim();
                    if (!text) return;
                    if (/^[\d.]+$/.test(text)) return;
                    if (/^\[\d+\]$/.test(text)) return;
                    if (a.classList.contains('wiki-link-internal')) return;
                    nuke(a);
                });

                document.querySelectorAll('div, span').forEach(el => {
                    if (el.childNodes.length === 1 && el.firstChild.nodeType === Node.TEXT_NODE) {
                        const text = el.textContent.trim();
                        if (text.length >= 6 && text.length <= 15 && el.classList.contains(text)) {
                            nuke(el);
                        }
                    }
                });
            };

            const scheduleScan = () => {
                if (!scanScheduled) {
                    scanScheduled = true;
                    window.requestAnimationFrame(scan);
                }
            };

            const triggerDelayedSafetyScan = () => {
                scheduleScan();
                setTimeout(scheduleScan, 500);
                setTimeout(scheduleScan, 1500);
            };

            const observer = new MutationObserver((mutations) => {
                if (mutations.some(m => m.addedNodes.length > 0)) {
                    scheduleScan();
                }
            });

            const start = () => {
                if (document.body) {
                    observer.observe(document.body, { childList: true, subtree: true });
                    triggerDelayedSafetyScan();
                } else {
                    window.requestAnimationFrame(start);
                }
            };
            start();

            window.addEventListener('popstate', triggerDelayedSafetyScan);
            window.addEventListener('load', triggerDelayedSafetyScan, { once: true });
        })();
    }
    // ======================= [모듈 1: 나무위키 끝] ============================



    // =========================================================================
    // 📦 [모듈 2] 툰코(Toonkor) 배너/팝업 차단 & 뷰어 스크롤 메뉴 숨김/표시 v1.3
    // - 작동 조건: 모든 toonkor 도메인 (001.toonkor.net 등 포함)
    // =========================================================================
    if (ENABLE_MODULES.toonkor && /toonkor/i.test(currentHost)) {
        (function() {
            const CONFIG = {
                hideSensitivity: 20,       // 아래로 스크롤 시 메뉴 숨김 예민감도 (px)
                showSensitivity: 40,       // 위로 스크롤 시 메뉴 표시 예민감도 (px)
                topAlwaysShowOffset: 80,   // 최상단 항상 표시 영역 (px)
                disableTouchToggle: false, // 기존 화면 터치 토글 비활성화 여부
                blockBannersAndPopup: true // 상·하단 도박 배너 및 텔레그램 팝업 자동 제거
            };

            if (CONFIG.blockBannersAndPopup) {
                const tkCleanStyle = document.createElement('style');
                tkCleanStyle.textContent = `
                    .col-md-12.mobile-banner,
                    section.top_banner,
                    .main_top_bann,
                    .main_top_bann2,
                    .banner_m,
                    #banner_21_img,
                    a:has(> #banner_21_img),
                    div.bn.bnt,
                    #nad,
                    .ad-zone,
                    #tkpopOv,
                    .tkpop-overlay {
                        display: none !important;
                        width: 0 !important;
                        height: 0 !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        pointer-events: none !important;
                        visibility: hidden !important;
                    }
                `;
                (document.head || document.documentElement).appendChild(tkCleanStyle);
            }

            runAtDocumentEnd(function() {
                const isViewerPage = document.getElementById('toon_img') || document.querySelector('.bottom-navbar');
                if (!isViewerPage) return;

                if (CONFIG.disableTouchToggle && window.jQuery) {
                    window.jQuery('.contents').off('click');
                }

                let isMenuVisible = true;

                function setMenuVisibility(show) {
                    const epPanel = document.getElementById('tk-ep-panel');
                    if (!show && epPanel && epPanel.classList.contains('on')) {
                        return;
                    }

                    const $ = window.jQuery;
                    const currentY = window.pageYOffset || document.documentElement.scrollTop || 0;

                    if ($) {
                        if (!show) {
                            if (currentY > 100) $('.at-navbar').hide();
                            $('.btn-resource').hide();
                            $('.bottom-navbar').hide();
                            $('#asideMenu').hide();
                        } else {
                            $('.at-navbar').show();
                            $('.btn-resource').show();
                            $('.bottom-navbar').show();
                            $('#asideMenu').show();
                        }
                    } else {
                        const displayVal = show ? '' : 'none';
                        document.querySelectorAll('.bottom-navbar, .btn-resource, .at-navbar, #asideMenu').forEach(el => {
                            el.style.display = displayVal;
                        });
                    }

                    isMenuVisible = show;
                    if (typeof window._show_menu !== 'undefined') {
                        window._show_menu = show;
                    }
                }

                const contentsEl = document.querySelector('.contents');
                if (contentsEl && !CONFIG.disableTouchToggle) {
                    contentsEl.addEventListener('click', function() {
                        setTimeout(() => {
                            if (typeof window._show_menu !== 'undefined') {
                                isMenuVisible = window._show_menu;
                            }
                        }, 10);
                    });
                }

                let lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
                let accumulatedDown = 0;
                let accumulatedUp = 0;
                let ticking = false;

                function onScrollUpdate() {
                    ticking = false;
                    const currentY = window.pageYOffset || document.documentElement.scrollTop || 0;
                    const maxScrollY = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight) - window.innerHeight;

                    if (currentY < 0 || (maxScrollY > 0 && currentY > maxScrollY)) {
                        lastScrollY = Math.max(0, Math.min(currentY, maxScrollY));
                        return;
                    }

                    if (currentY <= CONFIG.topAlwaysShowOffset) {
                        if (!isMenuVisible) setMenuVisibility(true);
                        accumulatedDown = 0;
                        accumulatedUp = 0;
                        lastScrollY = currentY;
                        return;
                    }

                    const delta = currentY - lastScrollY;
                    if (delta > 0) {
                        accumulatedDown += delta;
                        accumulatedUp = 0;
                        if (isMenuVisible && accumulatedDown >= CONFIG.hideSensitivity) {
                            setMenuVisibility(false);
                            accumulatedDown = 0;
                        }
                    } else if (delta < 0) {
                        accumulatedUp += Math.abs(delta);
                        accumulatedDown = 0;
                        if (!isMenuVisible && accumulatedUp >= CONFIG.showSensitivity) {
                            setMenuVisibility(true);
                            accumulatedUp = 0;
                        }
                    }
                    lastScrollY = currentY;
                }

                window.addEventListener('scroll', function() {
                    if (!ticking) {
                        ticking = true;
                        window.requestAnimationFrame(onScrollUpdate);
                    }
                }, { passive: true });
            });
        })();
    }
    // ======================== [모듈 2: 툰코 끝] ===============================



    // =========================================================================
    // 📦 [모듈 3] YouTube Background Play, Max Quality, Smart PiP & Customizer v38.0
    // - 작동 조건: youtube.com 접속 시
    // - 통합 내역:
    //   1) 백그라운드 재생 (v2.6 순정 상태 위장 + _lact 갱신)
    //   2) 최고 화질(1080p~4K) 자동 고정
    //   3) /watch 전용 반투명 PiP 버튼 & 댓글 스크롤 시 자동 숨김
    //   4) My YouTube Customizer v1.6 (일시정지 팝업·실시간 채팅 차단, 플레이리스트 고정·순환, 절전 방지, 광고 기능 주석 보존)
    // =========================================================================
    if (ENABLE_MODULES.youtube && currentHost.includes('youtube.com')) {
        (function() {
            const YT_CONFIG = {
                autoMaxQuality: true,     // 최고 화질 자동 고정 켜기/끄기
                targetRes: 'hd2160',      // 목표 최대 화질 ('hd2160'=4K, 'hd1440'=QHD, 'hd1080'=FHD)
                pipIdleOpacity: '0.40'    // 평소 PiP 버튼 투명도 (0.1 ~ 1.0)
            };

            /**
             * [공통 유틸리티] CSS 스타일 주입 함수 (GM_addStyle 및 표준 <style> 태그 모두 호환)
             */
            function injectModuleStyle(cssText, id) {
                if (id && document.getElementById(id)) return;
                if (typeof GM_addStyle === 'function') {
                    const styleEl = GM_addStyle(cssText);
                    if (id && styleEl) styleEl.id = id;
                    return;
                }
                const style = document.createElement('style');
                if (id) style.id = id;
                style.textContent = cssText;
                (document.head || document.documentElement).appendChild(style);
            }

            // [3-1] 백그라운드 재생 활성화 (document-start 시점 상태 위장)
            try {
                Object.defineProperties(document, {
                    'hidden': { get: () => false, configurable: true },
                    'webkitHidden': { get: () => false, configurable: true },
                    'visibilityState': { get: () => 'visible', configurable: true },
                    'webkitVisibilityState': { get: () => 'visible', configurable: true }
                });
            } catch (e) {}

            const blockBgEvents = (e) => {
                e.stopImmediatePropagation();
            };
            ['visibilitychange', 'webkitvisibilitychange', 'mozvisibilitychange', 'pagehide'].forEach(evt => {
                window.addEventListener(evt, blockBgEvents, true);
                document.addEventListener(evt, blockBgEvents, true);
            });

            const keepAliveLact = () => {
                if (typeof window._lact !== 'undefined') {
                    window._lact = Date.now();
                }
            };
            ['touchstart', 'click', 'scroll', 'keydown'].forEach(evt => {
                window.addEventListener(evt, keepAliveLact, { passive: true });
            });

            let lastTimeUpdateLact = 0;
            document.addEventListener('timeupdate', () => {
                const now = Date.now();
                if (now - lastTimeUpdateLact > 20000) {
                    lastTimeUpdateLact = now;
                    keepAliveLact();
                }
            }, true);

            // [3-2] 최고 화질(1080p 이상) 자동 고정 로직
            const setYtLocalStorageQuality = () => {
                if (!YT_CONFIG.autoMaxQuality) return;
                try {
                    const now = Date.now();
                    const qualityPayload = {
                        data: JSON.stringify({ quality: 2160, previousQuality: 1080 }),
                        expiration: now + 31536000000,
                        creation: now
                    };
                    localStorage.setItem('yt-player-quality', JSON.stringify(qualityPayload));
                } catch (e) {}
            };
            setYtLocalStorageQuality();

            const applyMaxQualityToPlayer = () => {
                if (!YT_CONFIG.autoMaxQuality) return;
                try {
                    const player = document.getElementById('movie_player') || document.querySelector('.html5-video-player');
                    if (!player || typeof player.getAvailableQualityLevels !== 'function') return;

                    const available = player.getAvailableQualityLevels();
                    if (!available || available.length === 0) return;

                    const qualityOrder = ['highres', 'hd2160', 'hd1440', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny'];
                    const startIndex = Math.max(0, qualityOrder.indexOf(YT_CONFIG.targetRes));

                    let chosen = available[0];
                    for (let i = startIndex; i < qualityOrder.length; i++) {
                        if (available.includes(qualityOrder[i])) {
                            chosen = qualityOrder[i];
                            break;
                        }
                    }

                    if (typeof player.setPlaybackQualityRange === 'function') {
                        player.setPlaybackQualityRange(chosen, chosen);
                    }
                    if (typeof player.setPlaybackQuality === 'function') {
                        player.setPlaybackQuality(chosen);
                    }
                } catch (e) {}
            };

            let lastQualityVideoSrc = '';
            document.addEventListener('playing', (e) => {
                if (e.target && e.target.tagName === 'VIDEO') {
                    keepAliveLact();
                    if (e.target.currentSrc !== lastQualityVideoSrc) {
                        lastQualityVideoSrc = e.target.currentSrc;
                        applyMaxQualityToPlayer();
                        setTimeout(applyMaxQualityToPlayer, 400);
                    }
                }
            }, true);

            // ============================================================================
            // [3-3] My YouTube Customizer (기존 style.css + content.js 이식 및 iOS 수동 정지 판별 보강)
            // ============================================================================
            function initYouTubeCustomizerModule() {
                // 1. 기존 style.css 원본 그대로 주입 (임의 수정 금지)
                const customizerCss = `
                #chat-container,
                #chat,
                ytd-live-chat-frame,
                ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-live-chat-description"] {
                display: none !important;
                }

                ytd-watch-flexy[playlist] #related {
                display: none !important;
                }

                ytd-watch-flexy[playlist] .html5-endscreen,
                ytd-watch-flexy[playlist] .ytp-ce-element {
                display: none !important;
                }
                `;
                injectModuleStyle(customizerCss, 'my-youtube-customizer-style');

                // 2. 기존 content.js (광고 제거 및 주석 보존 확정본) + iOS 사파리 수동 일시정지 오작동 방지
                /**
                 * [아키텍처 및 유지보수 주의사항 - 임의 수정 금지]
                 * 1. checkAndLockPlaylist / updateFirstItemUrl / ended 리스너:
                 *    플레이리스트 고정 및 마지막 곡 종료 후 첫 곡 순환 로직이 완성되어 있으므로 구조 변경 금지.
                 * 2. [광고 기능 제거 완료 - 복구 및 임의 수정 금지] handleAds 내 배속(16.0) 및 시간 이동(duration - 0.05) 수치:
                 *    기존 버전의 광고 스킵/배속/시간 이동/음소거 기능은 모두 비활성화(주석 처리) 완료되었음.
                 * 3. [일시정지 자동 복구 수정 기록 - 의미 없는 반복 수정 금지] isUserPaused 기반 자동 재생 복구:
                 *    - 모바일 사파리 터치(touchstart/pointerdown/click) 및 모바일 컨트롤 오버레이(#player-control-overlay 등) 선택자 필수 유지.
                 *    - iOS 다이내믹 아일랜드/잠금화면/제어센터 수동 정지 인식을 위한 MediaSession 후킹 및 원본 Document.prototype.hidden 전환 시점(1500ms) 판별 로직 임의 제거·축소 금지.
                 *    - 화면 잠금/탭 전환/사파리 내림 시에만 자동 복구(lastBgTransitionTime < 1500)하고, 포그라운드 시청 중 정지나 백그라운드 안정 재생 중 정지는 사용자 수동 정지(isUserPaused = true)로 보존할 것.
                 * 4. [코드 구조 유지 및 의미 없는 반복 수정 금지]:
                 *    - 테스트 완료된 원본(content.js)의 함수 배치 및 실행 순서를 절대 변경하지 말 것.
                 */

                let activeListId = null;
                let fallbackPlaylistUrl = null;

                /* [광고 기능 제거 기록 - 관련 상태 변수 완전 비활성화 (이후 의미 없는 수정 금지)]
                let isAdPlaying = false;
                let prevMuted = false;
                let prevPlaybackRate = 1.0;
                */

                // 사용자가 직접 일시정지했는지 여부를 추적 (시스템 강제 일시정지와 구분)
                let isUserPaused = false;
                let lastUserInteractionTime = 0;
                let lastBgTransitionTime = 0;
                let lastTrackTransitionTime = 0;
                let lastAdShowingTime = 0;

                // [일시정지 자동 복구 수정 기록 - 삭제 금지] [3-1]의 document.hidden 위장과 무관하게 실제 iOS 화면 잠금/탭 전환 상태를 감지
                const nativeHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
                const nativeVisDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
                function isRealHidden() {
                    try {
                        if (nativeHiddenDesc && typeof nativeHiddenDesc.get === 'function') {
                            return !!nativeHiddenDesc.get.call(document);
                        }
                        if (nativeVisDesc && typeof nativeVisDesc.get === 'function') {
                            return nativeVisDesc.get.call(document) !== 'visible';
                        }
                    } catch (e) {}
                    return false;
                }

                let wasRealHidden = isRealHidden();
                function syncVisibilityTransition() {
                    const curHidden = isRealHidden();
                    if (curHidden && !wasRealHidden) {
                        // 화면 잠금, 사파리 탭 전환, 사파리 내림 발생 시점 기록
                        lastBgTransitionTime = Date.now();
                    }
                    wasRealHidden = curHidden;
                    return curHidden;
                }

                window.addEventListener('blur', syncVisibilityTransition, true);
                window.addEventListener('focus', syncVisibilityTransition, true);
                window.addEventListener('pageshow', syncVisibilityTransition, true);

                // [일시정지 자동 복구 수정 기록 - 삭제 금지] iOS 다이내믹 아일랜드·잠금화면·제어센터·이어폰 수동 정지/재생 감지용 MediaSession 후킹
                function setupMediaSessionHook() {
                    if (!('mediaSession' in navigator) || ! window.MediaSession) return;
                    try {
                        const proto = window.MediaSession.prototype;
                        if (proto && typeof proto.setActionHandler === 'function' && !proto.setActionHandler._ytCustomPatched) {
                            const origSetActionHandler = proto.setActionHandler;
                            const wrappedSetActionHandler = function(action, handler) {
                                if (action === 'pause' || action === 'stop') {
                                    const wrappedPause = function() {
                                        isUserPaused = true;
                                        lastUserInteractionTime = Date.now();
                                        if (typeof handler === 'function') return handler.apply(this, arguments);
                                        const v = document.querySelector('video.html5-main-video, video');
                                        if (v && !v.paused) v.pause();
                                    };
                                    return origSetActionHandler.call(this, action, wrappedPause);
                                }
                                if (action === 'play') {
                                    const wrappedPlay = function() {
                                        isUserPaused = false;
                                        if (typeof handler === 'function') return handler.apply(this, arguments);
                                        const v = document.querySelector('video.html5-main-video, video');
                                        if (v && v.paused) v.play().catch(() => {});
                                    };
                                    return origSetActionHandler.call(this, action, wrappedPlay);
                                }
                                return origSetActionHandler.apply(this, arguments);
                            };
                            wrappedSetActionHandler._ytCustomPatched = true;
                            proto.setActionHandler = wrappedSetActionHandler;
                        }
                        // 모바일 유튜브 기본 핸들러 미등록 상태 대비 초기 바인딩
                        navigator.mediaSession.setActionHandler('pause', () => {
                            isUserPaused = true;
                            lastUserInteractionTime = Date.now();
                            const v = document.querySelector('video.html5-main-video, video');
                            if (v && !v.paused) v.pause();
                        });
                        navigator.mediaSession.setActionHandler('play', () => {
                            isUserPaused = false;
                            const v = document.querySelector('video.html5-main-video, video');
                            if (v && v.paused) v.play().catch(() => {});
                        });
                    } catch (e) {}
                }
                setupMediaSessionHook();

                // 일시정지 확인 팝업("계속 시청하시겠습니까?") 노출 여부 확인 (PC/모바일 겸용)
                function isConfirmPopupVisible() {
                    const dialogs = document.querySelectorAll('yt-confirm-dialog-renderer, ytm-you-there-renderer');
                    for (let i = 0; i < dialogs.length; i++) {
                        const dialog = dialogs[i];
                        const rect = dialog.getBoundingClientRect();
                        const paperDialog = dialog.closest('tp-yt-paper-dialog, [ role="dialog" ]');
                        if ((rect.width > 0 && rect.height > 0) ||
                            (paperDialog && !paperDialog.hasAttribute('hidden') && paperDialog.getAttribute('aria-hidden') !== 'true')) {
                            return true;
                        }
                    }
                    return false;
                }

                // [유지 - 수정 금지] 플레이리스트 첫 번째 곡 URL 확보
                function updateFirstItemUrl() {
                    const firstItem = document.querySelector('ytd-playlist-panel-renderer a#wc-endpoint');
                    if (firstItem && firstItem.href) {
                        fallbackPlaylistUrl = firstItem.href;
                    }
                }

                // [유지 - 수정 금지] 플레이리스트 이탈 감지 및 강제 복귀
                function checkAndLockPlaylist() {
                    const currentUrl = new URL(window.location.href);
                    const listParam = currentUrl.searchParams.get('list');

                    if (currentUrl.pathname !== '/watch') {
                        activeListId = null;
                        fallbackPlaylistUrl = null;
                        return;
                    }

                    if (listParam) {
                        if (activeListId !== listParam) {
                            activeListId = listParam;
                            fallbackPlaylistUrl = window.location.href;
                        }
                        updateFirstItemUrl();
                    } else if (activeListId && fallbackPlaylistUrl) {
                        window.location.replace(fallbackPlaylistUrl);
                    }
                }

                window.addEventListener('yt-navigate-finish', () => {
                    isUserPaused = false;
                    lastTrackTransitionTime = Date.now();
                    checkAndLockPlaylist();
                });
                checkAndLockPlaylist();

                // [일시정지 자동 복구 수정 기록 - 임의 축소 금지] 모바일 사파리 터치/포인터 및 모바일 플레이어 컨트롤 오버레이(#player-control-overlay 등) 포함 감지
                const PLAYER_INTERACTION_SELECTOR = [
                    '#movie_player',
                    '.html5-video-player',
                    'ytd-player',
                    'ytm-player',
                    '#player',
                    '#player-container-id',
                    '#player-control-overlay',
                    '.player-controls-content',
                    'ytm-custom-control',
                    '.ytp-play-button',
                    'button[aria-label*="일시중지"]',
                    'button[aria-label*="Pause"]',
                    'button[aria-label*="재생"]',
                    'button[aria-label*="Play"]'
                ].join(', ');

                function recordUserInteraction(e) {
                    if (!e.isTrusted) return;
                    if (e.type === 'keydown') {
                        if (['Space', 'KeyK', 'MediaPlayPause'].includes(e.code) || [' ', 'k', 'K'].includes(e.key)) {
                            lastUserInteractionTime = Date.now();
                        }
                        return;
                    }
                    if (e.target && typeof e.target.closest === 'function' && e.target.closest(PLAYER_INTERACTION_SELECTOR)) {
                        lastUserInteractionTime = Date.now();
                    }
                }

                ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'click'].forEach(evt => {
                    window.addEventListener(evt, recordUserInteraction, { capture: true, passive: true });
                });
                window.addEventListener('keydown', recordUserInteraction, true);

                // [유지 - 임의 변형 금지] 비디오 이벤트 감지를 통해 사용자 일시정지 vs 시스템 강제 일시정지 판별
                document.addEventListener('pause', (e) => {
                    if (e.target && e.target.tagName === 'VIDEO') {
                        const adPlayer = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
                        if (adPlayer) {
                            lastAdShowingTime = Date.now();
                            return;
                        }
                        // [광고 기능 제거 기록] isAdPlaying 조건만 주석 처리하고 원본 adPlayer 감지 로직 유지 (이후 의미 없는 수정 금지)
                        if (/* isAdPlaying || */ e.target.ended) {
                            lastTrackTransitionTime = Date.now();
                            return;
                        }

                        syncVisibilityTransition();

                        // 1. 최근 1000ms 이내에 플레이어 터치/클릭/단축키 또는 MediaSession 수동 정지가 있었다면 즉시 사용자 일시정지로 확정
                        if (Date.now() - lastUserInteractionTime < 1000) {
                            isUserPaused = true;
                            return;
                        }

                        // 2. 150ms 대기 후 실제 백그라운드 전환(화면 잠금/탭 전환/사파리 내림) 여부와 대조하여 자동 복구 vs 수동 정지 판별
                        setTimeout(() => {
                            if (!e.target.paused || e.target.ended || isUserPaused) return;

                            const curHidden = syncVisibilityTransition();
                            const now = Date.now();

                            // 시스템 강제 정지로 인정하여 자동 복구할 4가지 조건:
                            // ① 화면 잠금 / 사파리 탭 전환 / 사파리 내림 직후 (1500ms 이내)
                            // ② 광고 종료 직후 (1500ms 이내)
                            // ③ 다음 곡 전환 로딩 직후 (3000ms 이내 또는 재생 시작 0.8초 미만)
                            // ④ "계속 시청하시겠습니까?" 일시정지 팝업 노출 시
                            const isSystemAutoPause =
                                (curHidden && (now - lastBgTransitionTime < 1500)) ||
                                (now - lastAdShowingTime < 1500) ||
                                (now - lastTrackTransitionTime < 3000) ||
                                (e.target.currentTime < 0.8) ||
                                isConfirmPopupVisible();

                            if (isSystemAutoPause) {
                                isUserPaused = false;
                                e.target.play().catch(() => {});
                            } else {
                                // 포그라운드 시청 중 정지(다이내믹 아일랜드/제어센터 포함) 또는 백그라운드 안정 재생 중 잠금화면 정지는 수동 정지로 보존
                                isUserPaused = true;
                            }
                        }, 150);
                    }
                }, true);

                // [유지 - 임의 조건 추가 금지] 재생 시작 시 사용자 일시정지 플래그 해제
                document.addEventListener('play', (e) => {
                    if (e.target && e.target.tagName === 'VIDEO') {
                        isUserPaused = false;
                        syncVisibilityTransition();
                    }
                }, true);

                /* [광고 기능 제거 기록 - 광고 스킵/오버레이 닫기/음소거/16배속/시간 점프 기능 전체 비활성화 (이후 의미 없는 수정 금지)]
                function handleAds() {
                  // 1. 스킵 버튼 및 오버레이 닫기 버튼 클릭 시도
                  const skipButtons = document.querySelectorAll(
                    '.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button-slot button, .ytp-ad-overlay-close-button'
                  );
                  skipButtons.forEach((btn) => btn.click());

                  // 2. 동영상 광고 감지 및 자연 종료 유도
                  const adPlayer = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
                  const video = document.querySelector('video.html5-main-video');

                  if (adPlayer && video) {
                    if (!isAdPlaying) {
                      isAdPlaying = true;
                      prevMuted = video.muted;
                      prevPlaybackRate = video.playbackRate < 16.0 ? video.playbackRate : 1.0;
                    }
                    video.muted = true;
                    video.playbackRate = 16.0;

                    // [수정 금지] 완전 끝(duration)으로 점프하면 스킵 대기 화면에서 멈추므로 0.05초 전으로 이동 후 재생 유지
                    if (isFinite(video.duration) && video.duration > 0.5 && video.currentTime < video.duration - 0.2) {
                      video.currentTime = video.duration - 0.05;
                    }
                    if (video.paused) {
                      video.play().catch(() => {});
                    }
                  } else if (isAdPlaying && video) {
                    // 광고가 끝나면 원래 사용자의 음소거 상태와 재생 속도로 복구
                    isAdPlaying = false;
                    video.muted = prevMuted;
                    video.playbackRate = prevPlaybackRate;

                    // 광고 종료 직후 본영상이 일시정지 상태로 로드되는 현상 방지
                    if (video.paused && !video.ended && !isUserPaused) {
                      video.play().catch(() => {});
                    }
                  }
                }
                */

                // [유지 - 내부 코드 순서 및 로직 임의 변경 금지]
                function observeYouTubeDOM() {
                    // [광고 기능 제거 기록 - handleAds 호출 비활성화 (이후 의미 없는 수정 금지)]
                    // handleAds();

                    // 일시정지 확인 팝업 자동 닫기 (화면 잠금/비가시 상태에서도 감지되도록 hidden 속성 체크 병행, 모바일 ytm-you-there-renderer 포함)
                    const dialogs = document.querySelectorAll('yt-confirm-dialog-renderer, ytm-you-there-renderer');
                    dialogs.forEach((dialog) => {
                        const rect = dialog.getBoundingClientRect();
                        const paperDialog = dialog.closest('tp-yt-paper-dialog, [role="dialog"]');
                        const isVisible =
                            (rect.width > 0 && rect.height > 0) ||
                            (paperDialog && !paperDialog.hasAttribute('hidden') && paperDialog.getAttribute('aria-hidden') !== 'true');

                        if (isVisible) {
                            const confirmBtn = dialog.querySelector('#confirm-button button, yt-button-renderer#confirm-button button, button');
                            if (confirmBtn) {
                                confirmBtn.click();
                                isUserPaused = false;
                                const video = document.querySelector('video.html5-main-video, video');
                                if (video && video.paused) {
                                    video.play().catch(() => {});
                                }
                            }
                        }
                    });

                    // 실시간 채팅 차단
                    const chatFrame = document.querySelector('ytd-live-chat-frame iframe#chatframe');
                    if (chatFrame && chatFrame.src !== 'about:blank') {
                        chatFrame.src = 'about:blank';
                    }

                    // 플레이리스트 활성화 시 첫 곡 URL 갱신 및 자동재생 토글 제어
                    if (activeListId) {
                        updateFirstItemUrl();
                        const autonavBtn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
                        if (autonavBtn) {
                            autonavBtn.click();
                        }
                    }
                }

                const observer = new MutationObserver(observeYouTubeDOM);
                observer.observe(document.body, { childList: true, subtree: true });

                // 0.2초 주기로 비사용자 일시정지(화면 잠금/탭 전환/팝업/트랙 전환) 상태를 상시 점검
                setInterval(() => {
                    /* [광고 기능 제거 기록 - 주기적 광고 스킵 호출 비활성화 (이후 의미 없는 수정 금지)]
                    if (isAdPlaying || document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting')) {
                      handleAds();
                    }
                    */

                    const curHidden = syncVisibilityTransition();

                    if (window.location.pathname === '/watch') {
                        const adPlayer = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
                        if (adPlayer) {
                            lastAdShowingTime = Date.now();
                            return;
                        }
                        const video = document.querySelector('video.html5-main-video, video');
                        // [광고 기능 제거 기록] 기존 !isAdPlaying을 원본의 !adPlayer 감지로 대체하여 광고 중 불필요한 개입 방지 (이후 의미 없는 수정 금지)
                        if (video && video.paused && !video.ended && !isUserPaused && !adPlayer /* && !isAdPlaying */) {
                            observeYouTubeDOM();
                            const now = Date.now();
                            const shouldRecover =
                                (curHidden && (now - lastBgTransitionTime < 1500)) ||
                                (now - lastAdShowingTime < 1500) ||
                                (now - lastTrackTransitionTime < 3000) ||
                                (video.currentTime < 0.8);

                            if (shouldRecover) {
                                video.play().catch(() => {});
                            }
                        }
                    }
                }, 200);

                // [유지 - 수정 금지] 플레이리스트 마지막 곡 종료 시 이탈 방지 및 첫 곡 순환
                document.addEventListener('ended', (e) => {
                    // 광고 영상이 끝나서 발생한 ended 이벤트는 무시
                    const adPlayer = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
                    // [광고 기능 제거 기록] isAdPlaying 조건만 주석 처리하고 원본 adPlayer 감지 로직 유지 (이후 의미 없는 수정 금지)
                    if (adPlayer /* || isAdPlaying */) return;

                    if (e.target && e.target.tagName === 'VIDEO') {
                        lastTrackTransitionTime = Date.now();
                        isUserPaused = false;
                    }

                    if (e.target && e.target.tagName === 'VIDEO' && activeListId) {
                        const nextBtn = document.querySelector('a.ytp-next-button');
                        let isLeavingPlaylist = false;

                        if (nextBtn && nextBtn.href) {
                            try {
                                const nextUrl = new URL(nextBtn.href, window.location.origin);
                                if (nextUrl.searchParams.get('list') !== activeListId) {
                                    isLeavingPlaylist = true;
                                }
                            } catch (err) {}
                        }

                        if (isLeavingPlaylist) {
                            e.stopImmediatePropagation();
                            const firstItem = document.querySelector('ytd-playlist-panel-renderer a#wc-endpoint');
                            if (firstItem) {
                                firstItem.click();
                            } else if (fallbackPlaylistUrl) {
                                window.location.replace(fallbackPlaylistUrl);
                            }
                        }
                    }
                }, true);

                // 화면을 켜둘 때 윈도우/모니터가 자동으로 절전 모드로 진입하지 않도록 방지 (Screen Wake Lock)
                let wakeLock = null;
                async function requestWakeLock() {
                    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
                        try {
                            if (!wakeLock || wakeLock.released) {
                                wakeLock = await navigator.wakeLock.request('screen');
                            }
                        } catch (err) {}
                    }
                }

                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') {
                        requestWakeLock();
                    }
                });
                requestWakeLock();
            }

            // [3-4] /watch 전용 반투명 PiP 버튼, 댓글 스크롤 시 자동 숨김 & Customizer 초기화 (document-idle 시점)
            runAtDocumentIdle(function() {
                if (window.top === window.self) {
                    initYouTubeCustomizerModule();
                }

                const ytPipStyle = `
                    #force-pip-btn {
                        position: fixed !important;
                        bottom: 76px !important;
                        right: 16px !important;
                        z-index: 2147483647 !important;
                        padding: 8px 13px !important;
                        background: rgba(220, 38, 38, 0.85) !important;
                        color: #fff !important;
                        border: 1px solid rgba(255, 255, 255, 0.25) !important;
                        border-radius: 8px !important;
                        cursor: pointer !important;
                        font-weight: 700 !important;
                        font-size: 12.5px !important;
                        backdrop-filter: blur(6px) !important;
                        -webkit-backdrop-filter: blur(6px) !important;
                        box-shadow: 0 3px 10px rgba(0,0,0,0.35) !important;
                        opacity: ${YT_CONFIG.pipIdleOpacity} !important;
                        transform: translateY(0) !important;
                        transition: opacity 0.22s ease, transform 0.22s ease !important;
                        user-select: none !important;
                        -webkit-tap-highlight-color: transparent !important;
                    }
                    #force-pip-btn:hover,
                    #force-pip-btn:active {
                        opacity: 0.95 !important;
                    }
                    #force-pip-btn.yt-pip-scroll-hidden {
                        opacity: 0 !important;
                        transform: translateY(20px) !important;
                        pointer-events: none !important;
                    }
                `;
                injectModuleStyle(ytPipStyle, 'yt-force-pip-style');

                let cachedVideo = null;
                let lastVideoCheckTime = 0;

                const isWatchPage = () => window.location.pathname.startsWith('/watch');

                const getActiveVideo = () => {
                    const now = Date.now();
                    if (cachedVideo && document.body.contains(cachedVideo) && (now - lastVideoCheckTime < 2000)) {
                        return cachedVideo;
                    }

                    let videos = Array.from(document.querySelectorAll('video'));
                    if (videos.length === 0) {
                        document.querySelectorAll('*').forEach(el => {
                            if (el.shadowRoot) {
                                videos.push(...el.shadowRoot.querySelectorAll('video'));
                            }
                        });
                    }

                    if (videos.length === 0) return null;

                    const mainVideo = videos.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
                    cachedVideo = mainVideo;
                    lastVideoCheckTime = now;
                    return mainVideo;
                };

                const togglePiP = () => {
                    const v = getActiveVideo();
                    if (!v) return;

                    if (typeof v.webkitSetPresentationMode === 'function') {
                        v.webkitSetPresentationMode(v.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
                    } else if (document.pictureInPictureElement) {
                        document.exitPictureInPicture().catch(console.error);
                    } else if (document.pictureInPictureEnabled) {
                        v.requestPictureInPicture().catch(console.error);
                    }
                };

                window.addEventListener('keydown', (e) => {
                    if (e.ctrlKey && e.key.toLowerCase() === 'p') {
                        togglePiP();
                    }
                });

                let pipCheckScheduled = false;
                const updatePipButton = () => {
                    pipCheckScheduled = false;
                    if (!document.body) return;

                    let btn = document.getElementById('force-pip-btn');

                    if (!isWatchPage()) {
                        if (btn) btn.style.setProperty('display', 'none', 'important');
                        return;
                    }

                    if (!document.querySelector('video')) return;

                    if (!btn) {
                        btn = document.createElement('button');
                        btn.id = 'force-pip-btn';
                        btn.innerText = 'PiP 모드';
                        btn.onclick = (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            togglePiP();
                        };
                        document.body.appendChild(btn);
                    } else {
                        btn.style.setProperty('display', 'block', 'important');
                    }
                };

                let lastYtScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
                let ytScrollTicking = false;

                const onYtScroll = () => {
                    ytScrollTicking = false;
                    const btn = document.getElementById('force-pip-btn');
                    if (!btn || !isWatchPage()) return;

                    const currentY = window.pageYOffset || document.documentElement.scrollTop || 0;
                    const delta = currentY - lastYtScrollY;

                    if (currentY <= 80) {
                        btn.classList.remove('yt-pip-scroll-hidden');
                    } else if (delta > 12) {
                        btn.classList.add('yt-pip-scroll-hidden');
                    } else if (delta < -18) {
                        btn.classList.remove('yt-pip-scroll-hidden');
                    }
                    lastYtScrollY = Math.max(0, currentY);
                };

                window.addEventListener('scroll', () => {
                    if (!ytScrollTicking) {
                        ytScrollTicking = true;
                        window.requestAnimationFrame(onYtScroll);
                    }
                }, { passive: true });

                const schedulePipUpdate = () => {
                    if (!pipCheckScheduled) {
                        pipCheckScheduled = true;
                        window.requestAnimationFrame(updatePipButton);
                    }
                };

                ['yt-navigate-finish', 'yt-page-data-updated', 'state-navigateend', 'popstate'].forEach(evt => {
                    window.addEventListener(evt, () => {
                        keepAliveLact();
                        schedulePipUpdate();
                        applyMaxQualityToPlayer();
                    });
                });

                const ytObserver = new MutationObserver((mutations) => {
                    if (mutations.some(m => m.addedNodes.length > 0)) {
                        schedulePipUpdate();
                    }
                });
                if (document.body) {
                    ytObserver.observe(document.body, { childList: true, subtree: true });
                }
                updatePipButton();
                applyMaxQualityToPlayer();
            });
        })();
    }
    // ======================= [모듈 3: 유튜브 끝] ==============================

    // =========================================================================
    // 📦 [모듈 4] Dcinside IP/반고닉 식별 & 핀셋 차단 경량화 버전 v7.2
    // [반복 금지 규칙 (Anti-Repeat Rules)]
    // 1. Object.defineProperty(window) 잠금, fetch/XHR 후킹, 이미지 강제 로더 절대 금지
    // 2. touchstart/pointerdown/click 이벤트 가로채기 및 pageshow 전체 DOM 재스캔 절대 금지
    // 3. javascript:go_statistics 정적 치환(sanitizeDcLinks) 및 초기 find_ab=no 쿠키 유지
    // 4. getCleanText 내 cloneNode(true) 사용 금지 및 .penalty-box CSS 숨김 금지
    // 5. dataset.dcProcessed 1회 처리 플래그 및 MutationObserver 광고 노드 필터링 유지
    // =========================================================================
    if (ENABLE_MODULES.dcinside && currentHost.includes('dcinside.com') && !/^(nstatic|dcimg\d*|dccdn\d*|dcm\d*)\./i.test(currentHost) && !/^image\//i.test(document.contentType || '')) {
        try {
            document.cookie = 'find_ab=no; expires=Thu, 01 Jan 2030 00:00:00 UTC; path=/; domain=.dcinside.com';
        } catch (e) {}

        runAtDocumentEnd(function() {
            const DC_MUTE_CONFIG = {
                confirmBeforeMute: true,  // [차단] 터치 시 확인 창 띄우기 (바로 차단하려면 false)
                autoBackOnPostMute: false,// 글 본문 상단에서 작성자 [차단] 시 자동으로 뒤로 가기 여부
                ips: [],                  // 코드 고정 차단 IP (예: ['58.120'])
                uids: [],                 // 코드 고정 차단 갤로그 ID (예: ['abcd1234'])
                nicks: [],                // 코드 고정 차단 고유 닉네임 (예: ['어그로고닉'])
                keywords: [],             // 코드 고정 차단 키워드 (예: ['카지노', '도박'])
                categories: []            // 카테고리 통째 차단 ('통피', '비공개', 'VPN', '개인', '반고닉')
            };

            const COMMON_DUP_NICKS = new Set(['ㅇㅇ', 'ㅇ', 'ㄴㄴ', '익명', 'dd', 'oo']);
            const STORAGE_KEY = 'dc_custom_mute_v1';

            const parseUidEntry = (entry) => {
                const str = String(entry || '').trim();
                const idx = str.indexOf(':');
                if (idx > 0) {
                    return { uid: str.slice(0, idx).trim(), nick: str.slice(idx + 1).trim() };
                }
                return { uid: str, nick: '' };
            };

            const normalizeData = (obj) => {
                const rawNicks = (obj && Array.isArray(obj.nicks)) ? obj.nicks : [];
                const safeNicks = rawNicks.map(n => String(n || '').trim()).filter(n => n && !COMMON_DUP_NICKS.has(n));
                return {
                    ips: (obj && Array.isArray(obj.ips)) ? Array.from(new Set(obj.ips.map(v => String(v || '').trim()).filter(Boolean))) : [],
                    uids: (obj && Array.isArray(obj.uids)) ? Array.from(new Set(obj.uids.map(v => String(v || '').trim()).filter(Boolean))) : [],
                    nicks: Array.from(new Set(safeNicks)),
                    keywords: (obj && Array.isArray(obj.keywords)) ? Array.from(new Set(obj.keywords.map(v => String(v || '').trim()).filter(Boolean))) : [],
                    t: (obj && typeof obj.t === 'number') ? obj.t : 0
                };
            };

            let cachedMutes = null;

            const loadSavedMutes = (forceReload = false) => {
                if (cachedMutes && !forceReload) return cachedMutes;
                try {
                    const raw = localStorage.getItem(STORAGE_KEY);
                    if (raw) {
                        cachedMutes = normalizeData(JSON.parse(raw));
                        return cachedMutes;
                    }
                } catch (e) {}
                cachedMutes = { ips: [], uids: [], nicks: [], keywords: [], t: 0 };
                return cachedMutes;
            };

            const saveMutesToStore = (data) => {
                const norm = normalizeData(data);
                const payload = {
                    ips: norm.ips,
                    uids: norm.uids,
                    nicks: norm.nicks,
                    keywords: norm.keywords,
                    t: Date.now()
                };
                cachedMutes = payload;
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
                } catch (e) {}
                return payload;
            };

            let dynamicMutes = loadSavedMutes(true);

            window.addEventListener('storage', (e) => {
                if (e.key === STORAGE_KEY) {
                    dynamicMutes = loadSavedMutes(true);
                    refreshAllMuteStates();
                }
            });

            const addMuteItem = (type, value) => {
                if (!value) return;
                dynamicMutes = loadSavedMutes();
                if (type === 'uids') {
                    const targetUid = parseUidEntry(value).uid;
                    if (!targetUid) return;
                    const exists = dynamicMutes.uids.some(e => parseUidEntry(e).uid === targetUid);
                    if (!exists) {
                        dynamicMutes.uids.push(value);
                        dynamicMutes = saveMutesToStore(dynamicMutes);
                    }
                    return;
                }
                if (!dynamicMutes[type].includes(value)) {
                    dynamicMutes[type].push(value);
                    dynamicMutes = saveMutesToStore(dynamicMutes);
                }
            };

            const removeMuteItem = (type, value) => {
                dynamicMutes = loadSavedMutes();
                if (type === 'uids') {
                    const targetUid = parseUidEntry(value).uid;
                    const removedEntries = dynamicMutes.uids.filter(e => parseUidEntry(e).uid === targetUid);
                    dynamicMutes.uids = dynamicMutes.uids.filter(e => parseUidEntry(e).uid !== targetUid);
                    removedEntries.forEach(e => {
                        const nk = parseUidEntry(e).nick;
                        if (nk) {
                            dynamicMutes.nicks = dynamicMutes.nicks.filter(item => item !== nk);
                        }
                    });
                } else {
                    dynamicMutes[type] = dynamicMutes[type].filter(item => item !== value);
                }
                dynamicMutes = saveMutesToStore(dynamicMutes);
            };

            function disableFindAbCookie() {
                try {
                    if (document.cookie.includes('find_ab=ok')) {
                        document.cookie = 'find_ab=no; expires=Thu, 01 Jan 2030 00:00:00 UTC; path=/; domain=.dcinside.com';
                    }
                    if (typeof window.setCookie_hk_hour === 'function' && !window.setCookie_hk_hour._dcPatched) {
                        const origSetCookie = window.setCookie_hk_hour;
                        const wrapped = function(name, value, expiredays) {
                            if (name === 'find_ab') return;
                            return origSetCookie.apply(this, arguments);
                        };
                        wrapped._dcPatched = true;
                        window.setCookie_hk_hour = wrapped;
                    }
                } catch (e) {}
            }

            function sanitizeDcLinks() {
                document.querySelectorAll('a[href*="go_statistics"]').forEach(a => {
                    const rawHref = a.getAttribute('href') || '';
                    const m = rawHref.match(/go_statistics\(\s*['"][^'"]*['"]\s*,\s*['"]([^'"]+)['"]/i);
                    if (m && m[1]) {
                        a.setAttribute('href', m[1].trim().replace(/^http:\/\/([^/]*dcinside\.com)/i, 'https://$1'));
                    }
                });
            }

            const dcStyle = document.createElement('style');
            dcStyle.id = 'dc-custom-stealth-style';
            dcStyle.textContent = `
                ul.gall-detail-lst ul.ginfo > li,
                .gallview-tit-box ul.ginfo2 > li {
                    max-width: none !important;
                    overflow: visible !important;
                }
                .dc-ip-tag-span,
                .dc-semi-tag-span,
                .dc-one-touch-mute-btn {
                    display: inline !important;
                    margin: 0 0 0 1px !important;
                    padding: 0 !important;
                    border: 0 !important;
                    background: transparent !important;
                    color: inherit !important;
                    font-size: 11px !important;
                    font-weight: normal !important;
                    line-height: inherit !important;
                    opacity: 0.85 !important;
                    vertical-align: baseline !important;
                    user-select: none;
                }
                .dc-one-touch-mute-btn {
                    cursor: pointer;
                }
                .dc-one-touch-mute-btn.is-muted {
                    opacity: 0.5 !important;
                    text-decoration: line-through;
                }
                #dc-mute-manage-bar {
                    text-align: center;
                    padding: 14px 10px;
                    font-size: 12px;
                }
                #dc-mute-manage-bar > button {
                    padding: 7px 14px;
                    border: 1px solid #ccc;
                    border-radius: 6px;
                    background: #f8f9fa;
                    color: #333;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
                }
                #dc-mute-modal-backdrop {
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.55);
                    z-index: 2147483646;
                    display: none;
                    align-items: center;
                    justify-content: center;
                    padding: 16px;
                    box-sizing: border-box;
                }
                #dc-mute-modal-backdrop.on {
                    display: flex;
                }
                #dc-mute-modal {
                    width: 100%;
                    max-width: 410px;
                    max-height: 82vh;
                    background: #fff;
                    color: #222;
                    border-radius: 12px;
                    box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                    font-family: -apple-system, BlinkMacSystemFont, "Malgun Gothic", sans-serif;
                }
                .dc-mm-head {
                    padding: 13px 16px;
                    background: #2b303a;
                    color: #fff;
                    font-size: 14px;
                    font-weight: 700;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }
                .dc-mm-close {
                    background: none;
                    border: 0;
                    color: #fff;
                    font-size: 18px;
                    cursor: pointer;
                    padding: 0 4px;
                }
                .dc-mm-body {
                    padding: 14px 16px;
                    overflow-y: auto;
                    flex: 1 1 auto;
                    font-size: 13px;
                }
                .dc-mm-sec-title {
                    font-weight: 700;
                    margin: 0 0 6px 0;
                    color: #444;
                    font-size: 12px;
                }
                .dc-mm-kw-row {
                    display: flex;
                    gap: 6px;
                    margin-bottom: 10px;
                }
                .dc-mm-kw-row input {
                    flex: 1 1 auto;
                    padding: 6px 10px;
                    border: 1px solid #ced4da;
                    border-radius: 6px;
                    font-size: 13px;
                    color: #222;
                    background: #fff;
                }
                .dc-mm-kw-row button {
                    flex: 0 0 auto;
                    padding: 6px 12px;
                    border: 0;
                    border-radius: 6px;
                    background: #3b5998;
                    color: #fff;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .dc-mm-chips {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                    margin-bottom: 14px;
                }
                .dc-mm-chip {
                    display: inline-flex;
                    align-items: center;
                    background: #f1f3f5;
                    border: 1px solid #dee2e6;
                    border-radius: 16px;
                    padding: 3px 9px;
                    font-size: 12px;
                    color: #333;
                }
                .dc-mm-chip button {
                    margin-left: 5px;
                    border: 0;
                    background: none;
                    color: #d9534f;
                    font-weight: 700;
                    font-size: 12px;
                    cursor: pointer;
                    padding: 0 2px;
                }
                .dc-mm-empty {
                    color: #999;
                    font-size: 12px;
                    margin-bottom: 14px;
                }
                .dc-mm-foot {
                    padding: 10px 12px;
                    border-top: 1px solid #eee;
                    background: #f8f9fa;
                    display: flex;
                    gap: 6px;
                    flex-wrap: wrap;
                }
                .dc-mm-foot button {
                    flex: 1 1 auto;
                    padding: 8px 6px;
                    border: 1px solid #ced4da;
                    border-radius: 6px;
                    background: #fff;
                    color: #333;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                }
                .dc-mm-foot button.danger {
                    color: #d9534f;
                    border-color: #f5c6cb;
                }
            `;
            (document.head || document.documentElement).appendChild(dcStyle);

            const ipCategories = [
                {
                    label: "통피",
                    ips: new Set([
                        "39.7", "39.118", "39.119", "61.43", "106.101", "106.102",
                        "110.70", "114.200", "114.201", "115.161", "117.111", "118.235",
                        "125.188", "175.223", "175.252", "210.125", "211.33", "211.36",
                        "211.224", "211.234", "211.235", "211.246", "223.32", "223.33",
                        "223.38", "223.39", "223.56", "223.57", "223.62"
                    ])
                },
                {
                    label: "비공개",
                    ips: new Set([
                        "8.20", "8.21", "8.22", "8.23", "8.25", "8.26", "8.28", "8.29",
                        "104.16", "104.17", "104.18", "104.19", "104.20", "104.21", "104.22",
                        "104.23", "104.24", "104.25", "104.26", "104.27", "104.28",
                        "141.101", "162.158", "162.159", "172.64", "172.65", "172.66", "172.67",
                        "172.68", "172.69", "172.70", "172.71", "172.224", "172.225", "172.226",
                        "172.227", "188.114", "198.41"
                    ])
                },
                {
                    label: "VPN",
                    ips: new Set([
                        "3.34", "3.35", "3.36", "3.37", "3.38", "3.39", "3.112", "3.113", "3.114", "3.115",
                        "13.112", "13.114", "13.115", "13.124", "13.125", "13.209", "15.164", "15.165",
                        "18.176", "18.177", "18.178", "18.179", "18.180", "18.181", "18.182", "18.183",
                        "20.196", "20.200", "20.214", "34.22", "34.47", "34.64", "34.84", "34.85", "34.146",
                        "35.187", "35.194", "35.200", "35.216", "37.19", "37.120",
                        "43.200", "43.201", "43.202", "43.203", "43.206", "43.207",
                        "45.12", "45.13", "45.14", "45.32", "45.63", "45.76", "45.77", "45.83", "45.87",
                        "45.89", "45.133", "45.134", "52.78", "52.79", "52.192", "52.193", "52.194",
                        "54.64", "54.65", "54.95", "54.178", "54.180", "54.199", "54.248", "54.250",
                        "64.176", "66.42", "77.111", "79.110", "84.17", "89.39", "89.40", "89.187",
                        "91.90", "91.108", "91.132", "92.119", "95.179",
                        "103.115", "103.125", "103.153", "103.208", "104.156", "104.207", "104.238",
                        "107.191", "108.61", "108.160", "108.162", "129.154", "132.145",
                        "138.2", "138.199", "139.84", "139.162", "139.180", "140.82", "140.238", "140.248",
                        "141.164", "144.24", "144.202", "146.56", "146.70", "149.28", "149.34", "149.40",
                        "149.88", "149.102", "149.154", "149.248", "150.230", "152.67", "152.70", "152.233",
                        "154.47", "155.138", "156.146", "158.101", "158.247", "167.179", "168.138", "169.150",
                        "172.104", "172.105", "172.233", "173.245", "178.249",
                        "185.123", "185.156", "185.159", "185.212", "185.220", "185.240", "185.242", "185.244", "185.246",
                        "192.145", "193.32", "193.122", "193.123", "193.148", "193.176",
                        "194.33", "194.35", "194.110", "194.226", "195.181", "198.13",
                        "202.182", "207.148", "207.246", "212.102", "216.128", "217.138"
                    ])
                }
            ];

            const getIpLabel = (ip) => {
                for (const category of ipCategories) {
                    if (category.ips.has(ip)) return category.label;
                }
                return "개인";
            };

            const getCleanText = (el) => {
                if (!el || !el.textContent) return '';
                return el.textContent.replace(/\[(?:통피|비공개|VPN|개인|반고닉|차단됨?)\]/g, '').trim();
            };

            const extractGallogId = (scopeEl) => {
                if (!scopeEl) return '';
                if (scopeEl.getAttribute && scopeEl.getAttribute('data-uid')) {
                    return scopeEl.getAttribute('data-uid').trim();
                }
                const uidNode = scopeEl.querySelector ? scopeEl.querySelector('[data-uid]') : null;
                if (uidNode && uidNode.getAttribute('data-uid')) {
                    return uidNode.getAttribute('data-uid').trim();
                }
                const blockNode = scopeEl.querySelector ? scopeEl.querySelector('.blockCommentId[data-info], .blockInfo[data-info]') : null;
                if (blockNode) {
                    const info = (blockNode.getAttribute('data-info') || '').trim();
                    if (info && !/^\d{1,3}\.\d{1,3}$/.test(info)) return info;
                }
                const gallogLinks = scopeEl.querySelectorAll ? scopeEl.querySelectorAll('a[href*="/gallog/"], [onclick*="gallog"]') : [];
                for (let i = 0; i < gallogLinks.length; i++) {
                    const href = gallogLinks[i].getAttribute('href') || '';
                    const onclick = gallogLinks[i].getAttribute('onclick') || '';
                    const mHref = href.match(/\/gallog\/([a-zA-Z0-9_.\-]+)/);
                    if (mHref && mHref[1] && mHref[1] !== 'index.php') return mHref[1];
                    const mClickPath = onclick.match(/\/gallog\/([a-zA-Z0-9_.\-]+)/);
                    if (mClickPath && mClickPath[1] && mClickPath[1] !== 'index.php') return mClickPath[1];
                    const mClickArg = onclick.match(/gallog[^'"]*['"]([a-zA-Z0-9_.\-]+)['"]/);
                    if (mClickArg && mClickArg[1] && mClickArg[1] !== 'index.php') return mClickArg[1];
                }
                return '';
            };

            const detectSemiFixedNick = (containerEl) => {
                if (!containerEl) return false;
                const spNick = containerEl.querySelector('.sp-nick');
                if (spNick) {
                    return !spNick.classList.contains('gonick') &&
                           !spNick.classList.contains('man') &&
                           !spNick.classList.contains('subman');
                }
                const pcIcon = containerEl.querySelector('.writer_nikcon img');
                if (pcIcon && pcIcon.src) {
                    return pcIcon.src.includes('nik.gif') && !pcIcon.src.includes('fix_nik.gif');
                }
                return false;
            };

            const findMobileWriterLi = (ginfoUl) => {
                if (!ginfoUl) return null;
                const lis = Array.from(ginfoUl.children);
                for (let i = 0; i < lis.length; i++) {
                    if (lis[i].dataset.rawIp || lis[i].querySelector('.sp-nick') || /\(\d{1,3}\.\d{1,3}\)\s*$/.test(getCleanText(lis[i]))) {
                        return lis[i];
                    }
                }
                if (lis.length < 3) return null;
                const dateIdx = lis.findIndex(li => /^(\d{2}:\d{2}|\d{2}\.\d{2}|\d{4}\.\d{2}\.\d{2})/.test(getCleanText(li)));
                if (dateIdx > 0) return lis[dateIdx - 1];
                return lis[0] || null;
            };

            const buildActiveMuteRules = () => {
                dynamicMutes = loadSavedMutes();
                const allMutedIps = [...DC_MUTE_CONFIG.ips, ...dynamicMutes.ips];
                const allMutedUidSet = new Set([
                    ...DC_MUTE_CONFIG.uids,
                    ...dynamicMutes.uids.map(e => parseUidEntry(e).uid)
                ]);
                const distinctNicksFromUids = dynamicMutes.uids
                    .map(e => parseUidEntry(e).nick)
                    .filter(nk => nk && !COMMON_DUP_NICKS.has(nk));
                const allMutedNicks = Array.from(new Set([
                    ...DC_MUTE_CONFIG.nicks,
                    ...dynamicMutes.nicks,
                    ...distinctNicksFromUids
                ])).filter(nk => !COMMON_DUP_NICKS.has(nk));
                const allMutedKeywords = [...DC_MUTE_CONFIG.keywords, ...dynamicMutes.keywords];

                return { allMutedIps, allMutedUidSet, allMutedNicks, allMutedKeywords };
            };

            function tagIPs() {
                const selectors = '.ip, .block-ip, ul.ginfo > li, .gallview-tit-box ul.ginfo2 > li:first-child';
                document.querySelectorAll(selectors).forEach(el => {
                    if (el.dataset.ipTagged === "true") return;
                    const text = getCleanText(el);
                    const ipMatch = text.match(/\((\d{1,3}\.\d{1,3})\)\s*$/);
                    if (ipMatch && ipMatch[1]) {
                        const ip = ipMatch[1];
                        const label = getIpLabel(ip);
                        const tagSpan = document.createElement('span');
                        tagSpan.className = 'dc-ip-tag-span';
                        tagSpan.innerText = `[${label}]`;
                        el.appendChild(tagSpan);
                        el.dataset.ipTagged = "true";
                        el.dataset.rawIp = ip;
                        el.dataset.ipCategory = label;
                    } else {
                        el.dataset.ipTagged = "true";
                    }
                });
            }

            const copyTextToClipboard = async (text) => {
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(text);
                        return true;
                    }
                } catch (e) {}
                try {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
                    document.body.appendChild(ta);
                    ta.focus();
                    ta.select();
                    const ok = document.execCommand('copy');
                    ta.remove();
                    return ok;
                } catch (e) {
                    return false;
                }
            };

            const refreshAllMuteStates = () => {
                document.querySelectorAll('[data-muted-hidden="true"]').forEach(el => {
                    el.style.removeProperty('display');
                    el.removeAttribute('data-muted-hidden');
                });
                document.querySelectorAll('[data-dc-processed="true"]').forEach(el => {
                    el.removeAttribute('data-dc-processed');
                });
                runDcTasks();
            };

            let modalBackdrop = null;
            function openMuteManagerModal() {
                dynamicMutes = loadSavedMutes();
                if (!modalBackdrop) {
                    modalBackdrop = document.createElement('div');
                    modalBackdrop.id = 'dc-mute-modal-backdrop';
                    modalBackdrop.innerHTML = `
                        <div id="dc-mute-modal" role="dialog" aria-label="차단 목록 관리">
                            <div class="dc-mm-head">
                                <span>🚫 디시 차단 관리 (키워드 / IP / 갤로그ID / 닉네임)</span>
                                <button type="button" class="dc-mm-close" aria-label="닫기">✕</button>
                            </div>
                            <div class="dc-mm-body">
                                <div class="dc-mm-sec-title">차단 키워드 추가 (제목·댓글 포함 시 숨김, 쉼표 구분 가능)</div>
                                <div class="dc-mm-kw-row">
                                    <input type="text" id="dc-mm-kw-input" placeholder="예: 카지노, 도박, 스포" autocomplete="off">
                                    <button type="button" id="dc-mm-kw-add-btn">+ 추가</button>
                                </div>
                                <div id="dc-mm-kw-list" class="dc-mm-chips"></div>

                                <div class="dc-mm-sec-title">차단된 유동 IP (✕ 터치 시 개별 해제)</div>
                                <div id="dc-mm-ip-list" class="dc-mm-chips"></div>

                                <div class="dc-mm-sec-title">핀셋 차단된 갤로그 ID (반고닉·고닉 고유 ID)</div>
                                <div id="dc-mm-uid-list" class="dc-mm-chips"></div>

                                <div class="dc-mm-sec-title">차단된 고유 닉네임 (모바일 목록 차단)</div>
                                <div id="dc-mm-nick-list" class="dc-mm-chips"></div>
                            </div>
                            <div class="dc-mm-foot">
                                <button type="button" id="dc-mm-copy-btn">📋 백업 복사</button>
                                <button type="button" id="dc-mm-restore-btn">📥 복원(붙여넣기)</button>
                                <button type="button" id="dc-mm-clear-btn" class="danger">🗑️ 전체 초기화</button>
                            </div>
                        </div>
                    `;
                    document.body.appendChild(modalBackdrop);

                    modalBackdrop.addEventListener('click', (e) => {
                        if (e.target === modalBackdrop || e.target.classList.contains('dc-mm-close')) {
                            modalBackdrop.classList.remove('on');
                        }
                    });

                    const kwInput = modalBackdrop.querySelector('#dc-mm-kw-input');
                    const handleAddKeywords = () => {
                        const raw = kwInput.value.trim();
                        if (!raw) return;
                        raw.split(',').forEach(part => {
                            const clean = part.trim();
                            if (clean) addMuteItem('keywords', clean);
                        });
                        kwInput.value = '';
                        renderModalLists();
                        refreshAllMuteStates();
                    };
                    modalBackdrop.querySelector('#dc-mm-kw-add-btn').addEventListener('click', handleAddKeywords);
                    kwInput.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddKeywords();
                        }
                    });

                    modalBackdrop.querySelector('#dc-mm-copy-btn').addEventListener('click', async () => {
                        dynamicMutes = loadSavedMutes();
                        const exportObj = {
                            keywords: dynamicMutes.keywords,
                            ips: dynamicMutes.ips,
                            uids: dynamicMutes.uids,
                            nicks: dynamicMutes.nicks
                        };
                        const exportStr = JSON.stringify(exportObj);
                        const ok = await copyTextToClipboard(exportStr);
                        if (ok) {
                            alert(`✅ 클립보드에 차단 목록이 복사되었습니다!\n\n${exportStr}`);
                        } else {
                            prompt('아래 텍스트를 복사해 보관하세요:', exportStr);
                        }
                    });

                    modalBackdrop.querySelector('#dc-mm-restore-btn').addEventListener('click', () => {
                        const input = prompt('백업해 둔 JSON 텍스트를 붙여넣으세요:\n예: {"keywords":["도박"],"ips":["39.7"],"uids":["abc1234:ㅇㅇ"],"nicks":["어그로"]}');
                        if (!input) return;
                        try {
                            const parsed = JSON.parse(input.trim());
                            dynamicMutes = loadSavedMutes();
                            if (Array.isArray(parsed.keywords)) {
                                parsed.keywords.forEach(kw => {
                                    const cleanKw = String(kw).trim();
                                    if (cleanKw && !dynamicMutes.keywords.includes(cleanKw)) dynamicMutes.keywords.push(cleanKw);
                                });
                            }
                            if (Array.isArray(parsed.ips)) {
                                parsed.ips.forEach(ip => {
                                    const cleanIp = String(ip).trim();
                                    if (cleanIp && !dynamicMutes.ips.includes(cleanIp)) dynamicMutes.ips.push(cleanIp);
                                });
                            }
                            if (Array.isArray(parsed.uids)) {
                                parsed.uids.forEach(u => {
                                    const targetUid = parseUidEntry(u).uid;
                                    if (targetUid && !dynamicMutes.uids.some(e => parseUidEntry(e).uid === targetUid)) {
                                        dynamicMutes.uids.push(String(u).trim());
                                    }
                                });
                            }
                            if (Array.isArray(parsed.nicks)) {
                                parsed.nicks.forEach(nk => {
                                    const cleanNk = String(nk).trim();
                                    if (cleanNk && !COMMON_DUP_NICKS.has(cleanNk) && !dynamicMutes.nicks.includes(cleanNk)) {
                                        dynamicMutes.nicks.push(cleanNk);
                                    }
                                });
                            }
                            dynamicMutes = saveMutesToStore(dynamicMutes);
                            renderModalLists();
                            refreshAllMuteStates();
                            alert('✅ 차단 목록이 성공적으로 복원되었습니다!');
                        } catch (err) {
                            alert('❌ 올바른 백업 형식(JSON)이 아닙니다.');
                        }
                    });

                    modalBackdrop.querySelector('#dc-mm-clear-btn').addEventListener('click', () => {
                        if (confirm('저장된 모든 차단 목록(키워드·IP·갤로그ID·닉네임)을 초기화하시겠습니까?')) {
                            dynamicMutes = saveMutesToStore({ ips: [], uids: [], nicks: [], keywords: [] });
                            renderModalLists();
                            refreshAllMuteStates();
                        }
                    });
                }

                renderModalLists();
                modalBackdrop.classList.add('on');
            }

            function renderModalLists() {
                if (!modalBackdrop) return;
                dynamicMutes = loadSavedMutes();
                const kwBox = modalBackdrop.querySelector('#dc-mm-kw-list');
                const ipBox = modalBackdrop.querySelector('#dc-mm-ip-list');
                const uidBox = modalBackdrop.querySelector('#dc-mm-uid-list');
                const nickBox = modalBackdrop.querySelector('#dc-mm-nick-list');
                kwBox.innerHTML = '';
                ipBox.innerHTML = '';
                uidBox.innerHTML = '';
                nickBox.innerHTML = '';

                if (dynamicMutes.keywords.length === 0) {
                    kwBox.innerHTML = '<span class="dc-mm-empty">등록된 차단 키워드가 없습니다.</span>';
                } else {
                    dynamicMutes.keywords.forEach(kw => {
                        const chip = document.createElement('span');
                        chip.className = 'dc-mm-chip';
                        chip.textContent = kw;
                        const delBtn = document.createElement('button');
                        delBtn.type = 'button';
                        delBtn.textContent = '✕';
                        delBtn.onclick = () => {
                            removeMuteItem('keywords', kw);
                            renderModalLists();
                            refreshAllMuteStates();
                        };
                        chip.appendChild(delBtn);
                        kwBox.appendChild(chip);
                    });
                }

                if (dynamicMutes.ips.length === 0) {
                    ipBox.innerHTML = '<span class="dc-mm-empty">차단된 IP가 없습니다.</span>';
                } else {
                    dynamicMutes.ips.forEach(ip => {
                        const chip = document.createElement('span');
                        chip.className = 'dc-mm-chip';
                        chip.textContent = `${ip}[${getIpLabel(ip)}]`;
                        const delBtn = document.createElement('button');
                        delBtn.type = 'button';
                        delBtn.textContent = '✕';
                        delBtn.onclick = () => {
                            removeMuteItem('ips', ip);
                            renderModalLists();
                            refreshAllMuteStates();
                        };
                        chip.appendChild(delBtn);
                        ipBox.appendChild(chip);
                    });
                }

                if (dynamicMutes.uids.length === 0) {
                    uidBox.innerHTML = '<span class="dc-mm-empty">핀셋 차단된 갤로그 ID가 없습니다.</span>';
                } else {
                    dynamicMutes.uids.forEach(entry => {
                        const { uid, nick } = parseUidEntry(entry);
                        const chip = document.createElement('span');
                        chip.className = 'dc-mm-chip';
                        chip.textContent = nick ? `${nick}(#${uid})` : `#${uid}`;
                        const delBtn = document.createElement('button');
                        delBtn.type = 'button';
                        delBtn.textContent = '✕';
                        delBtn.onclick = () => {
                            removeMuteItem('uids', uid);
                            renderModalLists();
                            refreshAllMuteStates();
                        };
                        chip.appendChild(delBtn);
                        uidBox.appendChild(chip);
                    });
                }

                if (dynamicMutes.nicks.length === 0) {
                    nickBox.innerHTML = '<span class="dc-mm-empty">차단된 고유 닉네임이 없습니다.</span>';
                } else {
                    dynamicMutes.nicks.forEach(nk => {
                        const chip = document.createElement('span');
                        chip.className = 'dc-mm-chip';
                        chip.textContent = nk;
                        const delBtn = document.createElement('button');
                        delBtn.type = 'button';
                        delBtn.textContent = '✕';
                        delBtn.onclick = () => {
                            removeMuteItem('nicks', nk);
                            renderModalLists();
                            refreshAllMuteStates();
                        };
                        chip.appendChild(delBtn);
                        nickBox.appendChild(chip);
                    });
                }
            }

            function updateManageBar() {
                dynamicMutes = loadSavedMutes();
                const totalCount =
                    dynamicMutes.ips.length +
                    dynamicMutes.uids.length +
                    dynamicMutes.nicks.length +
                    dynamicMutes.keywords.length;
                let bar = document.getElementById('dc-mute-manage-bar');
                if (!bar && document.body) {
                    bar = document.createElement('div');
                    bar.id = 'dc-mute-manage-bar';
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.onclick = openMuteManagerModal;
                    bar.appendChild(btn);
                    document.body.appendChild(bar);
                }
                if (bar) {
                    const targetText = `🚫 차단 관리 / 키워드 추가 (${totalCount}건 적용 중)`;
                    const btn = bar.querySelector('button');
                    if (btn && btn.textContent !== targetText) {
                        btn.textContent = targetText;
                    }
                }
            }

            function processPostViewHeader(rules) {
                const { allMutedIps, allMutedUidSet, allMutedNicks } = rules;
                const headerTargets = document.querySelectorAll('.gallview-tit-box ul.ginfo2 > li:first-child, .gallview_head .gall_writer');

                headerTargets.forEach(headerEl => {
                    let ip = headerEl.dataset.dcIp || headerEl.getAttribute('data-ip') || headerEl.dataset.rawIp || '';
                    let nick = headerEl.dataset.dcNick || headerEl.getAttribute('data-nick') || '';
                    let uid = headerEl.dataset.dcUid || '';

                    if (headerEl.dataset.dcProcessed !== 'true') {
                        const cleanText = getCleanText(headerEl);
                        if (!ip) {
                            const ipMatch = cleanText.match(/\((\d{1,3}\.\d{1,3})\)\s*$/);
                            if (ipMatch) ip = ipMatch[1];
                        }
                        if (!nick) {
                            const nickEl = headerEl.querySelector('.nickname, .nick');
                            if (nickEl) {
                                nick = getCleanText(nickEl).replace(/\(\d{1,3}\.\d{1,3}\)\s*$/, '').trim();
                            } else {
                                nick = cleanText.replace(/\(\d{1,3}\.\d{1,3}\)\s*$/, '').trim();
                            }
                        }

                        const headerBox = headerEl.closest('.gallview-tit-box, .gallview_head') || headerEl;
                        if (!ip && !uid) {
                            uid = extractGallogId(headerEl) || extractGallogId(headerBox);
                        }

                        headerEl.dataset.dcIp = ip;
                        headerEl.dataset.dcNick = nick;
                        headerEl.dataset.dcUid = uid;
                        headerEl.dataset.dcProcessed = 'true';

                        if (!ip && !nick && !uid) return;

                        const isSemi = !ip && detectSemiFixedNick(headerEl);
                        if (isSemi && !headerEl.querySelector('.dc-semi-tag-span')) {
                            const semiSpan = document.createElement('span');
                            semiSpan.className = 'dc-semi-tag-span';
                            semiSpan.innerText = '[반고닉]';
                            headerEl.appendChild(semiSpan);
                        }

                        if (!headerEl.querySelector('.dc-one-touch-mute-btn')) {
                            const muteBtn = document.createElement('span');
                            muteBtn.className = 'dc-one-touch-mute-btn';
                            muteBtn.addEventListener('click', (e) => {
                                e.preventDefault();
                                e.stopPropagation();

                                const currentlyMuted = muteBtn.classList.contains('is-muted');
                                if (currentlyMuted) {
                                    if (ip) {
                                        removeMuteItem('ips', ip);
                                    } else {
                                        if (uid) removeMuteItem('uids', uid);
                                        if (nick) removeMuteItem('nicks', nick);
                                    }
                                    refreshAllMuteStates();
                                    return;
                                }

                                if (ip) {
                                    if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`본문 유동 IP [${ip}] 유저를 차단하시겠습니까?`)) {
                                        addMuteItem('ips', ip);
                                        refreshAllMuteStates();
                                        if (DC_MUTE_CONFIG.autoBackOnPostMute) window.history.back();
                                    }
                                } else if (uid) {
                                    const typeLabel = isSemi ? '반고닉' : '고닉';
                                    if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`본문 ${typeLabel} [${nick}(#${uid})] 유저를 갤로그 ID로 핀셋 차단하시겠습니까?`)) {
                                        addMuteItem('uids', `${uid}:${nick}`);
                                        refreshAllMuteStates();
                                        if (DC_MUTE_CONFIG.autoBackOnPostMute) window.history.back();
                                    }
                                } else if (nick && !COMMON_DUP_NICKS.has(nick)) {
                                    if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`본문 닉네임 [${nick}] 유저를 차단하시겠습니까?`)) {
                                        addMuteItem('nicks', nick);
                                        refreshAllMuteStates();
                                        if (DC_MUTE_CONFIG.autoBackOnPostMute) window.history.back();
                                    }
                                }
                            }, false);
                            headerEl.appendChild(muteBtn);
                        }
                    }

                    const muteBtn = headerEl.querySelector('.dc-one-touch-mute-btn');
                    if (muteBtn) {
                        const isAlreadyMuted =
                            (ip && allMutedIps.some(t => ip.startsWith(t))) ||
                            (uid && allMutedUidSet.has(uid)) ||
                            (!ip && nick && !COMMON_DUP_NICKS.has(nick) && allMutedNicks.includes(nick));

                        const nextLabel = isAlreadyMuted ? '[차단됨]' : '[차단]';
                        if (muteBtn.textContent !== nextLabel) {
                            muteBtn.textContent = nextLabel;
                        }
                        muteBtn.classList.toggle('is-muted', !!isAlreadyMuted);
                    }
                });
            }

            function processItemsAndMute(rules) {
                const { allMutedIps, allMutedUidSet, allMutedNicks, allMutedKeywords } = rules;
                const itemSelectors = 'ul.gall-detail-lst > li, ul.typet-list > li, tr.ub-content, ul.all-comment-lst > li, .cmt_list > li.ub-content, .reply_list > li.ub-content';

                document.querySelectorAll(itemSelectors).forEach(item => {
                    if (item.dataset.dcProcessed === 'true') return;
                    item.dataset.dcProcessed = 'true';

                    const writerEl = item.querySelector('.gall_writer');
                    const ginfoUl = item.querySelector('ul.ginfo');
                    const mobileWriterLi = findMobileWriterLi(ginfoUl);

                    let ipEl = item.querySelector('.ip, .block-ip, [data-raw-ip]');
                    if (!ipEl && mobileWriterLi && (mobileWriterLi.dataset.rawIp || /\(\d{1,3}\.\d{1,3}\)\s*$/.test(getCleanText(mobileWriterLi)))) {
                        ipEl = mobileWriterLi;
                    }

                    let ip = (writerEl && writerEl.getAttribute('data-ip')) || (ipEl && ipEl.dataset.rawIp) || '';
                    if (!ip && ipEl) {
                        const m = getCleanText(ipEl).match(/\(?(\d{1,3}\.\d{1,3})\)?\s*$/);
                        if (m) ip = m[1];
                    }

                    let nickTargetEl = item.querySelector('a.nick, .nick, .gall_writer') || mobileWriterLi;
                    let nick = (writerEl && writerEl.getAttribute('data-nick')) || '';
                    if (!nick && nickTargetEl) {
                        nick = getCleanText(nickTargetEl).replace(/\(\d{1,3}\.\d{1,3}\)\s*$/, '').trim();
                    }

                    const uid = !ip ? extractGallogId(writerEl || item) : '';
                    const isSemi = !ip && detectSemiFixedNick(writerEl || mobileWriterLi || item);

                    let btnAnchor = ipEl || nickTargetEl;
                    const isNickAnchor = !ip && nickTargetEl && nickTargetEl.tagName === 'A' && nickTargetEl.classList.contains('nick');
                    if (btnAnchor && btnAnchor.tagName === 'A' && btnAnchor.classList.contains('nick')) {
                        btnAnchor = btnAnchor.parentElement || btnAnchor;
                    }

                    const rawSpIcon = item.querySelector('.sp-nick');
                    const iconOuter = (rawSpIcon && rawSpIcon.parentElement && rawSpIcon.parentElement.tagName === 'A' && !rawSpIcon.parentElement.classList.contains('nick'))
                        ? rawSpIcon.parentElement
                        : rawSpIcon;

                    if (isSemi && btnAnchor && !item.querySelector('.dc-semi-tag-span')) {
                        const semiSpan = document.createElement('span');
                        semiSpan.className = 'dc-semi-tag-span';
                        semiSpan.innerText = '[반고닉]';
                        if (isNickAnchor) {
                            nickTargetEl.insertAdjacentElement('afterend', semiSpan);
                        } else if (iconOuter && iconOuter.parentNode === btnAnchor) {
                            iconOuter.insertAdjacentElement('afterend', semiSpan);
                        } else {
                            btnAnchor.appendChild(semiSpan);
                        }
                    }

                    const isUnidentifiableCommonNick = !ip && !uid && COMMON_DUP_NICKS.has(nick);

                    if (btnAnchor && !item.querySelector('.dc-one-touch-mute-btn') && (ip || uid || (!isUnidentifiableCommonNick && nick))) {
                        const muteBtn = document.createElement('span');
                        muteBtn.className = 'dc-one-touch-mute-btn';
                        muteBtn.textContent = '[차단]';
                        muteBtn.addEventListener('click', (e) => {
                            e.preventDefault();
                            e.stopPropagation();

                            if (ip) {
                                if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`유동 IP [${ip}] 유저를 차단하시겠습니까?`)) {
                                    addMuteItem('ips', ip);
                                    refreshAllMuteStates();
                                }
                            } else if (uid) {
                                const typeLabel = isSemi ? '반고닉' : '고닉';
                                if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`${typeLabel} [${nick}(#${uid})] 유저를 갤로그 ID로 핀셋 차단하시겠습니까?`)) {
                                    addMuteItem('uids', `${uid}:${nick}`);
                                    refreshAllMuteStates();
                                }
                            } else if (nick && !COMMON_DUP_NICKS.has(nick)) {
                                const typeLabel = isSemi ? '반고닉' : '고닉';
                                if (!DC_MUTE_CONFIG.confirmBeforeMute || confirm(`${typeLabel} [${nick}] 유저를 닉네임으로 차단하시겠습니까?`)) {
                                    addMuteItem('nicks', nick);
                                    refreshAllMuteStates();
                                }
                            }
                        }, false);

                        const semiTag = item.querySelector('.dc-semi-tag-span');
                        if (semiTag && semiTag.parentNode === btnAnchor) {
                            semiTag.insertAdjacentElement('afterend', muteBtn);
                        } else if (isNickAnchor) {
                            nickTargetEl.insertAdjacentElement('afterend', muteBtn);
                        } else if (!ip && iconOuter && iconOuter.parentNode === btnAnchor) {
                            iconOuter.insertAdjacentElement('afterend', muteBtn);
                        } else {
                            btnAnchor.appendChild(muteBtn);
                        }
                    }

                    const textEl = item.querySelector('.subjectin, .subjectTxt, .gall_tit, .txt, .usertxt');
                    const contentText = textEl ? textEl.textContent : '';

                    let shouldMute = false;
                    if (ip && allMutedIps.some(targetIp => ip.startsWith(targetIp))) {
                        shouldMute = true;
                    } else if (ip && DC_MUTE_CONFIG.categories.length > 0 && DC_MUTE_CONFIG.categories.includes(getIpLabel(ip))) {
                        shouldMute = true;
                    } else if (isSemi && DC_MUTE_CONFIG.categories.includes('반고닉')) {
                        shouldMute = true;
                    } else if (uid && allMutedUidSet.has(uid)) {
                        shouldMute = true;
                    } else if (!ip && nick && !COMMON_DUP_NICKS.has(nick) && allMutedNicks.includes(nick)) {
                        shouldMute = true;
                    } else if (contentText && allMutedKeywords.some(kw => contentText.includes(kw))) {
                        shouldMute = true;
                    }

                    if (shouldMute) {
                        item.style.setProperty('display', 'none', 'important');
                        item.setAttribute('data-muted-hidden', 'true');
                    }
                });
            }

            function runDcTasks() {
                disableFindAbCookie();
                sanitizeDcLinks();
                const rules = buildActiveMuteRules();
                tagIPs();
                processPostViewHeader(rules);
                processItemsAndMute(rules);
                updateManageBar();
            }

            runDcTasks();

            const isRelevantAddedNode = (node) => {
                if (!node || node.nodeType !== 1) return false;
                const tag = node.tagName;
                if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'INS' || tag === 'IFRAME') return false;
                if (node.id === 'dc-mute-manage-bar' || node.id === 'dc-mute-modal-backdrop' || node.id === 'dc-custom-stealth-style') return false;
                const cls = node.classList;
                if (cls && (cls.contains('dc-ip-tag-span') || cls.contains('dc-semi-tag-span') || cls.contains('dc-one-touch-mute-btn') || cls.contains('dcads_slot') || cls.contains('kakao_ad_area'))) return false;
                if (tag === 'LI' || tag === 'TR' || tag === 'UL') return true;
                return !!(node.querySelector && node.querySelector('li, tr.ub-content, a[href*="go_statistics"]'));
            };

            let dcScheduled = false;
            const dcObserver = new MutationObserver((mutations) => {
                if (dcScheduled) return;
                const hasRelevantAdd = mutations.some(m => {
                    for (let i = 0; i < m.addedNodes.length; i++) {
                        if (isRelevantAddedNode(m.addedNodes[i])) return true;
                    }
                    return false;
                });
                if (hasRelevantAdd) {
                    dcScheduled = true;
                    window.requestAnimationFrame(() => {
                        dcScheduled = false;
                        runDcTasks();
                    });
                }
            });
            if (document.body) {
                dcObserver.observe(document.body, { childList: true, subtree: true });
            }
        });
    }
    // ====================== [모듈 4: 디시인사이드 끝] ==========================

    // =========================================================================
    // 📦 [모듈 5] Mobile Absolute Copy Unlocker 🔓 v10.1 (무소음 · 경량화 버전)
    // - 작동 조건: 네이버 블로그(blog.naver.com) & 티스토리(tistory.com) 접속 시
    // =========================================================================
    const isCopyUnlockTarget = currentHost.includes('blog.naver.com') || currentHost.includes('tistory.com');

    if (ENABLE_MODULES.copyUnlocker && isCopyUnlockTarget) {
        (function() {
            function injectCSS() {
                const root = document.head || document.documentElement;
                if (!root || document.getElementById('unlock-copy-css')) return;
                const style = document.createElement('style');
                style.id = 'unlock-copy-css';
                style.textContent = `
                    * {
                        -webkit-user-select: text !important;
                        -moz-user-select: text !important;
                        -ms-user-select: text !important;
                        user-select: text !important;
                        -webkit-touch-callout: default !important;
                    }
                `;
                root.appendChild(style);
            }

            const blockedEvents = ['contextmenu', 'selectstart', 'dragstart', 'copy', 'cut', 'paste'];
            blockedEvents.forEach(event => {
                document.addEventListener(event, function(e) {
                    e.stopPropagation();
                }, true);
            });

            injectCSS();
            const cssObserver = new MutationObserver(() => {
                if (!document.getElementById('unlock-copy-css')) injectCSS();
            });
            if (document.documentElement) {
                cssObserver.observe(document.documentElement, { childList: true });
            }
            window.addEventListener('DOMContentLoaded', () => {
                injectCSS();
                if (document.head) cssObserver.observe(document.head, { childList: true });
            }, { once: true });
        })();
    }
    // ====================== [모듈 5: 복사 해제 끝] ============================

// =========================================================================
    // 📦 [모듈 6] Spotify Web Player 광고 차단/음소거 & iOS 백그라운드 연속재생 v1.0
    // - 작동 조건: open.spotify.com 접속 시 (iOS 사파리는 '데스크톱 웹사이트 요청' 필수)
    // - 핵심 기능:
    //   1) document.hidden 위장 + 원본 Prototype 기반 실제 화면 잠금/탭 전환 판별
    //   2) MediaSession 후킹 (다이내믹 아일랜드·잠금화면·이어폰 수동 정지 보존)
    //   3) Detached <audio>/<video> 객체 직접 추적을 통한 백그라운드 끊김 자동 복구
    //   4) 광고 API 200 OK 위장 차단 + 뚫린 오디오 광고 자동 음소거 폴백
    // =========================================================================
    if (ENABLE_MODULES.spotify && currentHost === 'open.spotify.com') {
        (function() {
            const SP_CONFIG = {
                blockAdRequests: true,    // 광고 API 요청 위장 차단 (재생 프리징 발생 시 false로 변경해 음소거 폴백만 사용)
                autoMuteFallback: true,   // 차단 우회 오디오 광고 감지 시 자동 음소거
                hideUpgradeUI: true,      // 배너 및 프리미엄 업그레이드 유도 UI 숨김
                keepScreenAwake: false    // 화면 켜둠 유지(Wake Lock) 여부 (음악 감상 시 배터리 절약을 위해 기본 false)
            };

            // [6-1] 실제 화면 잠금/탭 전환 감지용 원본 Descriptor 백업 (위장 전 document-start 시점 확보)
            const nativeHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
            const nativeVisDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');

            function isRealHidden() {
                try {
                    if (nativeHiddenDesc && typeof nativeHiddenDesc.get === 'function') {
                        return !!nativeHiddenDesc.get.call(document);
                    }
                    if (nativeVisDesc && typeof nativeVisDesc.get === 'function') {
                        return nativeVisDesc.get.call(document) !== 'visible';
                    }
                } catch (e) {}
                return false;
            }

            // 백그라운드 재생 유지용 visibility 상태 위장
            try {
                Object.defineProperties(document, {
                    'hidden': { get: () => false, configurable: true },
                    'webkitHidden': { get: () => false, configurable: true },
                    'visibilityState': { get: () => 'visible', configurable: true },
                    'webkitVisibilityState': { get: () => 'visible', configurable: true }
                });
            } catch (e) {}

            const blockBgEvents = (e) => {
                e.stopImmediatePropagation();
            };
            ['visibilitychange', 'webkitvisibilitychange', 'mozvisibilitychange', 'pagehide'].forEach(evt => {
                window.addEventListener(evt, blockBgEvents, true);
                document.addEventListener(evt, blockBgEvents, true);
            });

            // 상태 추적 변수
            let isUserPaused = false;
            let lastUserInteractionTime = 0;
            let lastBgTransitionTime = 0;
            let lastTrackTransitionTime = 0;
            let lastAdPlayingTime = 0;
            let isAdMutedActive = false;

            let wasRealHidden = isRealHidden();
            function syncVisibilityTransition() {
                const curHidden = isRealHidden();
                if (curHidden && !wasRealHidden) {
                    lastBgTransitionTime = Date.now();
                }
                wasRealHidden = curHidden;
                return curHidden;
            }

            window.addEventListener('blur', syncVisibilityTransition, true);
            window.addEventListener('focus', syncVisibilityTransition, true);
            window.addEventListener('pageshow', syncVisibilityTransition, true);

            // [6-2] iOS 다이내믹 아일랜드·잠금화면·제어센터·이어폰 수동 제어 감지용 MediaSession 후킹
            function setupSpotifyMediaSessionHook() {
                if (!('mediaSession' in navigator) || !window.MediaSession) return;
                try {
                    const proto = window.MediaSession.prototype;
                    if (proto && typeof proto.setActionHandler === 'function' && !proto.setActionHandler._spBgPatched) {
                        const origSetActionHandler = proto.setActionHandler;
                        const wrappedSetActionHandler = function(action, handler) {
                            if (action === 'pause' || action === 'stop') {
                                const wrappedPause = function() {
                                    isUserPaused = true;
                                    lastUserInteractionTime = Date.now();
                                    if (typeof handler === 'function') return handler.apply(this, arguments);
                                };
                                return origSetActionHandler.call(this, action, wrappedPause);
                            }
                            if (action === 'play') {
                                const wrappedPlay = function() {
                                    isUserPaused = false;
                                    if (typeof handler === 'function') return handler.apply(this, arguments);
                                };
                                return origSetActionHandler.call(this, action, wrappedPlay);
                            }
                            if (action === 'nexttrack' || action === 'previoustrack') {
                                const wrappedSkip = function() {
                                    isUserPaused = false;
                                    lastTrackTransitionTime = Date.now();
                                    if (typeof handler === 'function') return handler.apply(this, arguments);
                                };
                                return origSetActionHandler.call(this, action, wrappedSkip);
                            }
                            return origSetActionHandler.apply(this, arguments);
                        };
                        wrappedSetActionHandler._spBgPatched = true;
                        proto.setActionHandler = wrappedSetActionHandler;
                    }
                } catch (e) {}
            }
            setupSpotifyMediaSessionHook();

            // [6-3] DOM 비부착(Detached) 오디오/비디오 객체 포함 미디어 추적 및 시스템 정지 복구
            const trackedMedia = new Set();
            let lastActiveMedia = null;
            const origMediaPlay = HTMLMediaElement.prototype.play;

            function parseDurationSec(str) {
                if (!str) return 0;
                const parts = str.trim().split(':').map(Number);
                if (parts.some(isNaN)) return 0;
                if (parts.length === 2) return parts[0] * 60 + parts[1];
                if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
                return 0;
            }

            function isSpotifyAdVisible() {
                // 1) 오디오 광고 전용 DOM 및 외부 광고주 배너 링크 감지
                const hasAdNode = !!document.querySelector(
                    '[data-testid="context-item-info-ad-title"], ' +
                    '[data-testid="context-item-info-ad-subtitle"], ' +
                    '[data-testid="now-playing-widget"] a[href*="spotify.com/ad"], ' +
                    '[data-testid="now-playing-widget"] a[target="_blank"]'
                );
                if (hasAdNode) return true;

                // 2) 탭 제목 & iOS MediaSession 메타데이터 감지 (백그라운드에서 가장 빠름)
                const docTitle = (document.title || '').trim();
                if (/^(Spotify\s*[–-]\s*)?(Advertisement|광고)$/i.test(docTitle)) return true;

                try {
                    const metaTitle = (navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title) || '';
                    if (/^(Advertisement|광고)$/i.test(metaTitle.trim())) return true;
                } catch (e) {}

                // 3) 일반 노래 링크가 있으면 여기서 즉시 종료 (불필요한 DOM 조회 생략)
                const widget = document.querySelector('[data-testid="now-playing-widget"]');
                if (!widget) return false;
                if (widget.querySelector('a[href*="/track/"], a[href*="/album/"], a[href*="/episode/"]')) {
                    return false;
                }

                // 4) 일반 트랙 링크가 없을 때만 광고 문구 및 짧은 길이+스킵잠금 복합 판별 실행
                const widgetText = (widget.textContent || '').trim();
                if (/(Advertisement|자세히 알아보기|Learn more|^광고$)/i.test(widgetText)) {
                    return true;
                }

                const durEl = document.querySelector('[data-testid="playback-duration"]');
                let durSec = parseDurationSec(durEl ? durEl.textContent : '');
                if (!durSec && lastActiveMedia && isFinite(lastActiveMedia.duration)) {
                    durSec = Math.round(lastActiveMedia.duration);
                }

                const nextBtn = document.querySelector('[data-testid="control-button-skip-forward"]');
                const isNextLocked = !!(nextBtn && (nextBtn.disabled || nextBtn.getAttribute('aria-disabled') === 'true'));

                if (isNextLocked && durSec >= 5 && durSec <= 35) {
                    return true;
                }

                return false;
            }

            function recoverPlayback(mediaEl) {
                if (!mediaEl) return;
                isUserPaused = false;
                try {
                    const p = origMediaPlay.call(mediaEl);
                    if (p && typeof p.catch === 'function') {
                        p.catch(() => {
                            // 직접 play() 실패 시 UI 재생 버튼 폴백 시도
                            const playBtn = document.querySelector('[data-testid="control-button-playpause"]');
                            const label = playBtn ? (playBtn.getAttribute('aria-label') || '') : '';
                            if (playBtn && /재생|Play/i.test(label) && !/일시정지|Pause/i.test(label)) {
                                playBtn.click();
                            }
                        });
                    }
                } catch (e) {}
            }

            function attachMediaListeners(el) {
                if (!el || el._spBgTracked) return;
                el._spBgTracked = true;
                trackedMedia.add(el);

                el.addEventListener('play', () => {
                    lastActiveMedia = el;
                    isUserPaused = false;
                    syncVisibilityTransition();
                });

                el.addEventListener('ended', () => {
                    lastTrackTransitionTime = Date.now();
                    isUserPaused = false;
                });

                el.addEventListener('pause', () => {
                    if (el.ended) {
                        lastTrackTransitionTime = Date.now();
                        return;
                    }

                    syncVisibilityTransition();

                    // 1. 최근 1000ms 이내 사용자 직접 터치/클릭/키보드/잠금화면 정지 시 수동 정지 확정
                    if (Date.now() - lastUserInteractionTime < 1000) {
                        isUserPaused = true;
                        return;
                    }

                    // 2. 150ms 후 시스템 강제 일시정지 여부 판별 후 자동 복구
                    setTimeout(() => {
                        if (!el.paused || el.ended || isUserPaused) return;

                        const curHidden = syncVisibilityTransition();
                        const now = Date.now();

                        const isSystemAutoPause =
                            (curHidden && (now - lastBgTransitionTime < 1500)) ||
                            (now - lastTrackTransitionTime < 3500) ||
                            (now - lastAdPlayingTime < 2000) ||
                            (el.currentTime < 0.8);

                        if (isSystemAutoPause) {
                            recoverPlayback(el);
                        } else {
                            isUserPaused = true;
                        }
                    }, 150);
                });
            }

            if (!origMediaPlay._spBgPatched) {
                const wrappedPlay = function() {
                    attachMediaListeners(this);
                    lastActiveMedia = this;
                    return origMediaPlay.apply(this, arguments);
                };
                wrappedPlay._spBgPatched = true;
                HTMLMediaElement.prototype.play = wrappedPlay;
            }

            // [6-4] 광고 API 요청 200 OK 위장 (DRM/음원 스트림 경로는 절대 건드리지 않음)
            if (SP_CONFIG.blockAdRequests) {
                const SAFE_ALLOW_PATTERNS = /fairplay|widevine|license|melody|storage-resolve|tracks|playlists/i;
                const AD_URL_PATTERNS = [
                    /\/ads\//i,
                    /\/ad-logic\//i,
                    /\/gabo-receiver-service\//i,
                    /doubleclick\.net/i,
                    /googlesyndication\.com/i
                ];

                const isAdRequest = (url) => {
                    if (!url) return false;
                    const str = typeof url === 'string' ? url : (url.url || '');
                    if (!str || SAFE_ALLOW_PATTERNS.test(str)) return false;
                    return AD_URL_PATTERNS.some(rx => rx.test(str));
                };

                const origFetch = window.fetch;
                window.fetch = function(input, init) {
                    if (isAdRequest(input)) {
                        return Promise.resolve(new Response('{}', {
                            status: 200,
                            headers: { 'Content-Type': 'application/json' }
                        }));
                    }
                    return origFetch.apply(this, arguments);
                };

                const origXhrOpen = XMLHttpRequest.prototype.open;
                XMLHttpRequest.prototype.open = function(method, url) {
                    this._isSpotifyAd = isAdRequest(url);
                    return origXhrOpen.apply(this, arguments);
                };

                const origXhrSend = XMLHttpRequest.prototype.send;
                XMLHttpRequest.prototype.send = function() {
                    if (this._isSpotifyAd) {
                        Object.defineProperty(this, 'status', { value: 200, configurable: true });
                        Object.defineProperty(this, 'readyState', { value: 4, configurable: true });
                        Object.defineProperty(this, 'responseText', { value: '{}', configurable: true });
                        Object.defineProperty(this, 'response', { value: '{}', configurable: true });
                        setTimeout(() => {
                            try {
                                this.dispatchEvent(new Event('readystatechange'));
                                this.dispatchEvent(new Event('load'));
                                this.dispatchEvent(new Event('loadend'));
                            } catch (e) {}
                        }, 10);
                        return;
                    }
                    return origXhrSend.apply(this, arguments);
                };
            }

            // [6-5] 배너·업그레이드 유도 UI 제거
            if (SP_CONFIG.hideUpgradeUI) {
                const spStyle = document.createElement('style');
                spStyle.id = 'sp-custom-clean-style';
                spStyle.textContent = `
                    [data-testid="ad-slot-container"],
                    [data-testid="billboard-ad"],
                    [data-testid="upgrade-button"],
                    a[href*="/premium/"],
                    div[data-testid="NPV_Panel_OpenDiv"] [data-testid*="ad"] {
                        display: none !important;
                    }
                `;
                (document.head || document.documentElement).appendChild(spStyle);
            }

            // [6-6] 사용자 플레이어 터치 감지, 상시 복구 워치독, 오디오 광고 음소거 폴백
            runAtDocumentEnd(function() {
                const SP_INTERACTION_SELECTOR = [
                    '[data-testid="control-button-playpause"]',
                    '[data-testid="play-button"]',
                    '[data-testid="now-playing-bar"]',
                    'button[aria-label*="일시정지"]',
                    'button[aria-label*="Pause"]',
                    'button[aria-label*="재생"]',
                    'button[aria-label*="Play"]'
                ].join(', ');

                function recordSpUserInteraction(e) {
                    if (!e.isTrusted) return;
                    if (e.type === 'keydown') {
                        const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
                        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                        if (e.code === 'Space' || e.code === 'MediaPlayPause' || e.key === ' ') {
                            lastUserInteractionTime = Date.now();
                        }
                        return;
                    }
                    if (e.target && typeof e.target.closest === 'function' && e.target.closest(SP_INTERACTION_SELECTOR)) {
                        lastUserInteractionTime = Date.now();
                    }
                }

                ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'click'].forEach(evt => {
                    window.addEventListener(evt, recordSpUserInteraction, { capture: true, passive: true });
                });
                window.addEventListener('keydown', recordSpUserInteraction, true);

                // 트랙 제목 변경 감지 (다음 곡 넘어갈 때 복구 타이머 갱신)
                let lastTrackTitle = '';
                const syncTrackChange = () => {
                    const titleEl = document.querySelector('[data-testid="context-item-link"]');
                    const currentTitle = titleEl ? titleEl.textContent.trim() : '';
                    if (currentTitle && currentTitle !== lastTrackTitle) {
                        lastTrackTitle = currentTitle;
                        lastTrackTransitionTime = Date.now();
                        isUserPaused = false;
                    }
                };

                // 0.3초 주기 워치독: 오디오 광고 자동 음소거 + 백그라운드 강제 정지 복구
                setInterval(() => {
                    const curHidden = syncVisibilityTransition();
                    syncTrackChange();

                    // 1) 오디오 광고 자동 음소거 폴백 (백그라운드에서도 작동하도록 미디어 객체 직접 제어)
                    if (SP_CONFIG.autoMuteFallback) {
                        const adNow = isSpotifyAdVisible();
                        if (adNow) {
                            lastAdPlayingTime = Date.now();
                            if (!isAdMutedActive) {
                                isAdMutedActive = true;
                                trackedMedia.forEach(m => {
                                    m._spPrevMuted = m.muted;
                                    m.muted = true;
                                });
                            }
                        } else if (isAdMutedActive) {
                            isAdMutedActive = false;
                            trackedMedia.forEach(m => {
                                if (typeof m._spPrevMuted === 'boolean') {
                                    m.muted = m._spPrevMuted;
                                    delete m._spPrevMuted;
                                } else {
                                    m.muted = false;
                                }
                            });
                        }
                    }

                    // 2) 비사용자 일시정지 복구 점검
                    if (lastActiveMedia && lastActiveMedia.paused && !lastActiveMedia.ended && !isUserPaused) {
                        const now = Date.now();
                        const shouldRecover =
                            (curHidden && (now - lastBgTransitionTime < 1500)) ||
                            (now - lastTrackTransitionTime < 3500) ||
                            (now - lastAdPlayingTime < 2000) ||
                            (lastActiveMedia.currentTime < 0.8);

                        if (shouldRecover) {
                            recoverPlayback(lastActiveMedia);
                        }
                    }
                }, 300);

                // 선택적 화면 절전 방지 (기본 off)
                if (SP_CONFIG.keepScreenAwake) {
                    let wakeLock = null;
                    const requestWakeLock = async () => {
                        if ('wakeLock' in navigator && !isRealHidden()) {
                            try {
                                if (!wakeLock || wakeLock.released) {
                                    wakeLock = await navigator.wakeLock.request('screen');
                                }
                            } catch (e) {}
                        }
                    };
                    window.addEventListener('focus', requestWakeLock);
                    requestWakeLock();
                }
            });
        })();
    }
    // ======================= [모듈 6: 스포티파이 끝] ==========================

})();