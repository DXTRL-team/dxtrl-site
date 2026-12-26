import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import Page from './page';
const root=document.getElementById('genba-root');
if (root) hydrateRoot(root, <Page />);
