"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Modal, ModalContent, ModalDescription, ModalHeader, ModalTitle, ModalTrigger } from "@/components/ui/modal";
import { Field } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataPagination } from "@/components/ui/data-pagination";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { TICKET_STATUSES } from "@/lib/tickets/status";
import { notify } from "@/lib/notify";
import { designTokens } from "@/lib/design-tokens";

function GallerySection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="space-y-3">
      <h2 className="font-heading text-heading font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function DesignSystemGallery() {
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-10">
      <GallerySection id="tokens" title="Design tokens">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Typography and spacing</CardTitle>
              <CardDescription>CSS variables used by the application shell.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>Display {designTokens.typography.display}</p>
              <p>Title {designTokens.typography.title}</p>
              <p>Page gutter {designTokens.spacing.page}</p>
              <p>Radius {designTokens.radius.md}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Status colors</CardTitle>
              <CardDescription>Aligned with the ticket lifecycle. No sample tickets.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {TICKET_STATUSES.map((status) => (
                <StatusBadge key={status} status={status} />
              ))}
            </CardContent>
          </Card>
        </div>
      </GallerySection>

      <GallerySection id="actions" title="Buttons and badges">
        <div className="flex flex-wrap gap-2">
          <Button type="button">Primary</Button>
          <Button type="button" variant="secondary">
            Secondary
          </Button>
          <Button type="button" variant="outline">
            Outline
          </Button>
          <Button type="button" variant="ghost">
            Ghost
          </Button>
          <Button type="button" variant="destructive">
            Destructive
          </Button>
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
          <Badge variant="outline">Outline</Badge>
        </div>
      </GallerySection>

      <GallerySection id="forms" title="Inputs">
        <div className="grid max-w-md gap-4">
          <Field id="sample-name" label="Label" hint="Example field only.">
            <Input id="sample-name" name="sample-name" placeholder="Value" />
          </Field>
          <Field id="sample-notes" label="Notes">
            <Textarea id="sample-notes" name="sample-notes" rows={3} />
          </Field>
          <Field id="sample-channel" label="Channel">
            <Select defaultValue="standard">
              <SelectTrigger id="sample-channel" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="quickfix">QuickFix</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      </GallerySection>

      <GallerySection id="overlays" title="Dialog, modal, confirmation">
        <div className="flex flex-wrap gap-2">
          <Dialog>
            <DialogTrigger render={<Button type="button" variant="outline" />}>Open dialog</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Dialog</DialogTitle>
                <DialogDescription>Shared overlay primitive used by confirmation and modal.</DialogDescription>
              </DialogHeader>
              <DialogFooter showCloseButton />
            </DialogContent>
          </Dialog>
          <Modal>
            <ModalTrigger render={<Button type="button" variant="outline" />}>Open modal</ModalTrigger>
            <ModalContent size="lg">
              <ModalHeader>
                <ModalTitle>Modal</ModalTitle>
                <ModalDescription>Sized dialog wrapper. Not a second overlay system.</ModalDescription>
              </ModalHeader>
            </ModalContent>
          </Modal>
          <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
            Open confirmation
          </Button>
        </div>
        <ConfirmationDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Confirm example"
          description="This confirmation does not change any records."
          onConfirm={() => setConfirmOpen(false)}
        />
      </GallerySection>

      <GallerySection id="feedback" title="Empty, loading, error, toast">
        <div className="grid gap-4 lg:grid-cols-3">
          <EmptyState title="No rows" description="Pass title and description from the page. Do not hardcode counts." />
          <LoadingState label="Loading example" />
          <ErrorState title="Request failed" description="Show the server message when one exists." />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => notify({ title: "Notification example", description: "Sonner toast.", tone: "success" })}
        >
          Show toast
        </Button>
        <Button type="button" variant="ghost" onClick={() => toast.message("Plain toast")}>
          Show plain toast
        </Button>
      </GallerySection>

      <GallerySection id="table" title="Table and pagination">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Column</TableHead>
              <TableHead>Purpose</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Structure</TableCell>
              <TableCell>Presentational only. Rows come from the API later.</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <DataPagination page={page} pageSize={10} totalItems={35} onPageChange={setPage} />
      </GallerySection>
    </div>
  );
}
