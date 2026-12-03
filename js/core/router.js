import { closeModal } from '../ui/modal.js';

let routes = {};
let screenContainer = null;
let activeScreen = null;
let currentRoute = 'home';
let currentParams = {};
let historyStack = [];
const routeListeners = new Set();

export function registerRoutes(routeMap, containerEl) {
  routes = routeMap;
  screenContainer = containerEl;
}

export function getCurrentRoute() {
  return currentRoute;
}

export function getCurrentParams() {
  return currentParams;
}

export function getCurrentRouteConfig() {
  return routes[currentRoute] || null;
}

export function onRouteChange(listener) {
  routeListeners.add(listener);
  return () => routeListeners.delete(listener);
}

function notifyRoute() {
  const cfg = getCurrentRouteConfig();
  for (const fn of routeListeners) {
    try {
      fn(currentRoute, cfg);
    } catch {
      // Keep listeners resilient.
    }
  }
}

export function navigate(routeName, params = {}, { replace = false } = {}) {
  const target = routes[routeName];
  if (!target || !screenContainer) return;

  closeModal(true);

  if (activeScreen && typeof activeScreen.unmount === 'function') {
    activeScreen.unmount();
  }
  activeScreen = null;

  if (!replace && currentRoute && currentRoute !== routeName) {
    historyStack.push({ route: currentRoute, params: currentParams });
  }
  if (routeName === 'home') {
    historyStack = [];
  }

  currentRoute = routeName;
  currentParams = params && typeof params === 'object' ? { ...params } : {};
  screenContainer.innerHTML = '';
  activeScreen = target.createScreen();
  activeScreen.mount(screenContainer, currentParams);
  notifyRoute();
}

export function goBack() {
  const prev = historyStack.pop();
  if (prev) {
    navigate(prev.route, prev.params, { replace: true });
  } else {
    navigate('home', {}, { replace: true });
  }
}
