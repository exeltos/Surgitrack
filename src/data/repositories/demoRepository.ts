import {
  counts,
  deliveries,
  issues,
  movements,
  preparations,
  processLoads,
  purchaseOrders,
  recallCases,
  receipts,
  recycleBin,
  sets,
  sterilizationCycles,
  sterilizationReleases,
  tools,
  workflowCheckpoints,
} from '../demo';
import type {SurgiInitialData, SurgiRepository} from './types';
import {demoShiftDays, demoSortKey, resolveDemoToday, shiftDemoDates} from '../demoDates';

const cloneInitialData = (): SurgiInitialData => ({
  sets: sets.map(item => ({
    ...item,
    compositionTemplate: item.compositionTemplate?.map(line => ({...line})),
    legacyBarcodes: item.legacyBarcodes ? [...item.legacyBarcodes] : undefined,
    photos: item.photos ? item.photos.map(photo => ({...photo})) : undefined,
  })),
  tools: tools.map(item => ({
    ...item,
    legacyBarcodes: item.legacyBarcodes ? [...item.legacyBarcodes] : undefined,
    photos: item.photos ? item.photos.map(photo => ({...photo})) : undefined,
  })),
  movements: movements.map(item => ({...item})),
  issues: issues.map(item => ({...item, photos: item.photos ? item.photos.map(photo => ({...photo})) : undefined})),
  processLoads: processLoads.map(load => ({...load, items: load.items.map(item => ({...item}))})),
  receipts: receipts.map(item => ({...item})),
  deliveries: deliveries.map(item => ({...item})),
  purchaseOrders: purchaseOrders.map(order => ({...order, lines: order.lines.map(line => ({...line}))})),
  preparations: preparations.map(item => ({
    ...item,
    toolIds: [...item.toolIds],
    checkedToolIds: [...item.checkedToolIds],
  })),
  sterilizationReleases: sterilizationReleases.map(item => ({...item})),
  recallCases: recallCases.map(item => ({...item, items: item.items.map(line => ({...line}))})),
  sterilizationCycles: sterilizationCycles.map(item => ({...item, toolIds: [...item.toolIds]})),
  counts: counts.map(count => ({
    ...count,
    checkedToolIds: [...(count.checkedToolIds || [])],
    missing: [...(count.missing || [])],
  })),
  workflowCheckpoints: workflowCheckpoints.map(item => ({...item, checks: [...item.checks]})),
  recycleBin: structuredClone(recycleBin),
});

const newestFirst = <T>(list: T[], at: (item: T) => string | undefined) =>
  [...list].sort((a, b) => demoSortKey(at(b)).localeCompare(demoSortKey(at(a))));

/** Dates moved to today, today's times set from now, histories newest first (as the live records are). */
const loadDemo = (): SurgiInitialData => {
  const data = resolveDemoToday(shiftDemoDates(cloneInitialData(), demoShiftDays()));
  return {
    ...data,
    movements: newestFirst(data.movements, m => m.at),
    issues: newestFirst(data.issues, i => i.created),
    receipts: newestFirst(data.receipts || [], r => r.at),
    deliveries: newestFirst(data.deliveries || [], d => d.at),
    preparations: newestFirst(data.preparations || [], p => p.at),
    processLoads: newestFirst(data.processLoads || [], l => l.createdAt),
    sterilizationCycles: newestFirst(data.sterilizationCycles || [], c => c.completedAt),
    sterilizationReleases: newestFirst(data.sterilizationReleases || [], r => r.releasedAt),
    workflowCheckpoints: newestFirst(data.workflowCheckpoints || [], c => c.completedAt),
  };
};

export const demoSurgiRepository: SurgiRepository = {
  mode: 'DEMO',
  // Written as of one day; every date moves to today's equivalent, so the Demo always looks current.
  getInitialData: loadDemo,
};
