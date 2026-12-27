import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppErrorBoundary } from './AppErrorBoundary.js';
import { ModalErrorBoundary, RouteErrorBoundary } from './ErrorBoundary.js';

test('AppErrorBoundary renders standalone recovery UI without exposing error internals', () => {
  const instance = new AppErrorBoundary({
    children: React.createElement('div', null, 'Healthy app'),
  });

  // Healthy state renders children directly.
  assert.equal(renderToStaticMarkup(React.createElement(React.Fragment, null, instance.render())), '<div>Healthy app</div>');

  // Error state renders plain recovery screen with reload and home actions.
  instance.state = AppErrorBoundary.getDerivedStateFromError();
  const html = renderToStaticMarkup(React.createElement(React.Fragment, null, instance.render()));
  assert.match(html, /role="alert"/);
  assert.match(html, /Something went wrong/);
  assert.match(html, /Reload page/);
  assert.match(html, /Go home/);

  // componentDidCatch logs to console.error with boundary context.
  const logged: unknown[][] = [];
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };
  try {
    instance.componentDidCatch(new Error('Root crash'), { componentStack: '\n    at App' });
    assert.equal(logged.length, 1);
    assert.match(String(logged[0][0]), /AppErrorBoundary/);
  } finally {
    console.error = origError;
  }
});

test('RouteErrorBoundary renders Notice/Panel recovery card, supports retry/reload, and resets on resetKey change', () => {
  const instance = new RouteErrorBoundary({
    children: React.createElement('div', null, 'Route content'),
    resetKey: 'app:arena',
    onNavigateArena: () => {},
    onNavigateHome: () => {},
  });

  const chunkError = new TypeError('Failed to fetch dynamically imported module: /assets/Arena-abc.js');
  instance.state = {
    ...instance.state,
    ...RouteErrorBoundary.getDerivedStateFromError(chunkError),
  };

  const html = renderToStaticMarkup(React.createElement(React.Fragment, null, instance.render()));
  assert.match(html, /role="alert"/);
  assert.match(html, /This page could not be loaded/);
  assert.match(html, /Try again/);
  assert.match(html, /Reload page/);
  assert.match(html, /Go to the arena/);
  // Never leak raw error strings or asset paths in user-facing copy.
  assert.doesNotMatch(html, /Arena-abc\.js/);
  assert.doesNotMatch(html, /TypeError/);

  // Changing resetKey clears the error state automatically.
  const nextProps = { ...instance.props, resetKey: 'app:tracker' };
  const updatedBoundary = new RouteErrorBoundary(nextProps);
  updatedBoundary.state = { ...instance.state };
  let nextState: Partial<typeof instance.state> | null = null;
  updatedBoundary.setState = ((updater: unknown) => {
    nextState = typeof updater === 'function' ? updater(updatedBoundary.state, updatedBoundary.props) : updater;
  }) as typeof updatedBoundary.setState;

  updatedBoundary.componentDidUpdate(instance.props);
  assert.deepEqual(nextState, { hasError: false, error: null });
});

test('ModalErrorBoundary renders isolated overlay and inline ExamHall fallbacks with retry and dismiss actions', () => {
  let dismissed = 0;

  // Overlay modal layout
  const modalBoundary = new ModalErrorBoundary({
    children: React.createElement('div', null, 'Modal body'),
    label: 'Daily challenge',
    onDismiss: () => {
      dismissed += 1;
    },
  });
  modalBoundary.state = {
    ...modalBoundary.state,
    ...ModalErrorBoundary.getDerivedStateFromError(new Error('Render crash in modal')),
  };

  const modalHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, modalBoundary.render()));
  assert.match(modalHtml, /role="alertdialog"/);
  assert.match(modalHtml, /Could not open Daily challenge/);
  assert.match(modalHtml, /Try again/);
  assert.match(modalHtml, /Close/);
  assert.doesNotMatch(modalHtml, /Render crash in modal/);

  // Inline layout (ExamHall)
  const hallBoundary = new ModalErrorBoundary({
    children: React.createElement('div', null, 'ExamHall body'),
    layout: 'inline',
    label: 'Exam hall',
    dismissLabel: 'Return to lobby',
    onDismiss: () => {
      dismissed += 1;
    },
  });
  hallBoundary.state = {
    ...hallBoundary.state,
    ...ModalErrorBoundary.getDerivedStateFromError(new TypeError('Failed to fetch dynamically imported module')),
  };

  const hallHtml = renderToStaticMarkup(React.createElement(React.Fragment, null, hallBoundary.render()));
  assert.match(hallHtml, /role="alert"/);
  assert.match(hallHtml, /Could not open Exam hall/);
  assert.match(hallHtml, /Try again/);
  assert.match(hallHtml, /Return to lobby/);
  assert.match(hallHtml, /Reload page/);
  assert.equal(dismissed, 0);
});
