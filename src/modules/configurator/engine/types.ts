/**
 * The organ model of the configurator engine: the part of PipeCreator's TOrgan (u_Types.pas) that the placement uses.
 * Arrays are 1-based like in Delphi (index 0 is an unused placeholder), so the port of u_Plaatsing.pas reads line for line
 * like the original and gives the same result, also where the order of the loops matters (equal X, swaps).
 */

export type Shape = "CaratShape" | "VShape" | "SlashShape" | "EqualSpacedShape" | "CustomShape" | "FreeShape";
export type Side = "Left" | "Right";
export type Align = "Back" | "Front" | "FeethCenter";

/** One pipe of a template (catalog.json, made by tools/configurator_web_export.py in the PipeCreator repo). */
export type TemplatePipe = {
  midi: number;
  note: string;
  w: number; // outer width (mm)
  d: number; // outer depth (mm)
  h: number; // height above the pipe panel (mm, at least 50)
  footFromBack: number; // foot centre from the back of the pipe (mm)
  x: number; // foot centre on the panel as the template stores it (mm from the left)
  y: number; // idem, mm from the back
};

export type TemplateRow = { shape: string; side: string; align: string; back: number; left: number; right: number };

export type Template = {
  template: string; // file name without .dpp
  name: string;
  pipeType: string;
  pipes: number;
  noteLow: number;
  noteHigh: number;
  row1: TemplateRow;
  pipeList: TemplatePipe[];
};

export type Pipe = {
  midi: number;
  note: string;
  w: number;
  d: number;
  h: number;
  footFromBack: number;
  chest: number;
  group: number; // Pos.GroupNr
  fromLeft: number; // Pos.PipeNrFromLeft
  footX: number; // Pos.PPnlFtCntr
  footY: number;
  lTopX: number; // Pos.LTopCrnr / RBotCrnr (not read from the .dpp: 0 until placed)
  lTopY: number;
  rBotX: number;
  rBotY: number;
};

export type Group = {
  name: string;
  shape: string; // PlacingForm
  side: string; // BigPipeLeft_Right
  align: string; // Alignment
  back: number; // Margin.Back
  left: number;
  right: number;
  assocRank: number; // AssocGroup.RankNr (always 0 in the configurator)
  amountOfPipes: number;
  space: number; // SpaceBetweenPipes
  chest: number;
};

export type Rank = {
  name: string;
  template: string;
  pipeType: string;
  pipes: Pipe[]; // 1-based
  amountOfPipes: number;
  groups: Group[]; // 1-based; length may be larger than amountOfGroups (as DAr_Group in Delphi)
  amountOfGroups: number;
};

export type Chest = { x: number; y: number };

export type Organ = {
  chests: Chest[]; // 1-based
  ranks: Rank[]; // 1-based
  amountOfRanks: number;
};

export type PlaceMessage = { rankNr: number; groupNr: number; text: string };

/** A row as the user sets it (TRijInstelling). */
export type RowSetting = {
  firstPipe: number;
  shape: string;
  side: string;
  align: string;
  back: number;
  left: number;
  right: number;
  hasBack: boolean;
  hasLeft: boolean;
  hasRight: boolean;
  order: number[];
};
