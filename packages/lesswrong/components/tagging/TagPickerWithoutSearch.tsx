import React, { useState } from 'react';
import { useQuery } from "@/lib/crud/useQuery";
import { defineStyles, useStyles } from '@/components/hooks/useStyles';
import { useWikiLabels } from '../hooks/useWikiLabels';
import { TagPreviewFragmentMultiQuery } from './AllTagsAlphabetical';

// The tag picker for sites without a search server (search off): every tag,
// filtered by what the user types. Fine for a few hundred tags.

const styles = defineStyles("TagPickerWithoutSearch", (theme: ThemeType) => ({
  input: {
    display: 'block',
    width: 'calc(100% - 16px)',
    margin: 8,
    padding: '6px 8px',
    font: 'inherit',
    ...theme.typography.commentStyle,
    color: theme.palette.text.normal,
    background: 'transparent',
    border: theme.palette.greyBorder('1px', 0.2),
    borderRadius: 4,
    // The global input:focus reset would otherwise remove the border
    '&:focus': {
      border: theme.palette.greyBorder('1px', 0.4),
      outline: 'none',
    },
  },
  list: {
    maxHeight: 320,
    overflowY: 'auto',
  },
  hit: {
    display: 'block',
    width: '100%',
    padding: 8,
    textAlign: 'left',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    ...theme.typography.commentStyle,
    color: theme.palette.grey[900],
    '&:hover': {
      color: theme.palette.lwTertiary.main,
    },
  },
  empty: {
    padding: 8,
    ...theme.typography.commentStyle,
    color: theme.palette.text.dim,
  },
}));

const TagPickerWithoutSearch = ({ onTagSelected, onlyTags, numSuggestions }: {
  onTagSelected: (props: {tagId: string, tagName: string, tagSlug: string}) => void,
  onlyTags: boolean,
  numSuggestions: number,
}) => {
  const classes = useStyles(styles);
  const wikiLabels = useWikiLabels();
  const [query, setQuery] = useState("");
  const { data } = useQuery(TagPreviewFragmentMultiQuery, {
    variables: { selector: { allTagsAlphabetical: {} }, limit: 1000, enableTotal: false },
  });

  const needle = query.trim().toLowerCase();
  const tags = (data?.tags?.results ?? [])
    .filter(tag => !onlyTags || !tag.wikiOnly)
    .filter(tag => !needle || tag.name.toLowerCase().includes(needle));
  const shown = needle ? tags : tags.slice(0, Math.max(numSuggestions, 12));

  return <div>
    <input
      className={classes.input}
      type="text"
      value={query}
      placeholder={`Find a ${wikiLabels.tag.toLowerCase()}`}
      aria-label={`Find a ${wikiLabels.tag.toLowerCase()}`}
      onChange={ev => setQuery(ev.target.value)}
      onKeyDown={ev => {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        const match = shown[0];
        if (match) onTagSelected({ tagId: match._id, tagName: match.name, tagSlug: match.slug });
      }}
    />
    <div className={classes.list}>
      {shown.map(tag => <button
        type="button"
        key={tag._id}
        className={classes.hit}
        onClick={ev => {
          onTagSelected({ tagId: tag._id, tagName: tag.name, tagSlug: tag.slug });
          ev.stopPropagation();
        }}
      >{tag.name}</button>)}
      {data && shown.length === 0 && <div className={classes.empty}>No matches</div>}
    </div>
  </div>;
};

export default TagPickerWithoutSearch;
