<template>
  <!-- Exercises the vue-common-components templates with static data. -->
  <div class="mx-auto max-w-4xl space-y-6 p-5">
    <SectionCard title="All tasks" description="Static rows" icon="lucide-folder">
      <template #actions><StatusBadge status="Pending" /></template>
      <DataTable :columns="columns" :rows="rows" :row-route="(r) => `/components#${r.name}`" min-width="480px">
        <template #cell-status="{ value }"><StatusBadge :status="value" /></template>
      </DataTable>
    </SectionCard>
    <DataTable :columns="columns" :rows="[]" empty-title="Nothing here" />
    <EmptyState title="Empty demo" description="desc" />
    <p id="notify-check">{{ errorMessage({ messages: ['<b>Server says no</b>'] }) }}</p>
  </div>
</template>

<script setup>
import DataTable from '@/components/common/DataTable.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import SectionCard from '@/components/common/SectionCard.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import { errorMessage } from '@/utils/notify'

const rows = [
  { name: 'T-2', subject: 'Beta task', status: 'Approved', due: 3 },
  { name: 'T-1', subject: 'Alpha task', status: 'Rejected', due: 10 },
  { name: 'T-3', subject: 'Gamma', status: 'Unknown status', due: null },
]
const columns = [
  { key: 'subject', label: 'Subject' },
  { key: 'status', label: 'Status', width: '10rem' },
  { key: 'due', label: 'Due', width: '6rem', align: 'right' },
]
</script>
