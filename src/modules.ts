// The members of the modules a ReasonML solution on Exercism can use. The track
// builds with BuckleScript (bs-platform 9), which ships OCaml 4.06's standard
// library together with the Js and Belt modules. Upper-case names are
// submodules or constructors, and the rest are values.

const list = `length hd tl nth nth_opt rev init append rev_append concat flatten iter iteri map mapi
rev_map fold_left fold_right iter2 map2 rev_map2 fold_left2 fold_right2 for_all exists for_all2
exists2 mem memq find find_opt filter find_all partition assoc assoc_opt assq assq_opt mem_assoc
mem_assq remove_assoc remove_assq split combine sort stable_sort fast_sort sort_uniq merge
compare_lengths compare_length_with cons`;

const array = `length get set make create_float init make_matrix append concat sub copy fill blit
to_list of_list iter iteri map mapi fold_left fold_right iter2 map2 for_all exists mem memq sort
stable_sort fast_sort unsafe_get unsafe_set`;

const string = `length get make init sub blit concat iter iteri map mapi trim escaped index index_opt
rindex rindex_opt index_from index_from_opt rindex_from rindex_from_opt contains contains_from
rcontains_from uppercase_ascii lowercase_ascii capitalize_ascii uncapitalize_ascii compare equal
split_on_char to_seq of_seq copy fill uppercase lowercase capitalize uncapitalize`;

const char = `code chr escaped lowercase uppercase lowercase_ascii uppercase_ascii compare equal`;

const bytes = `length get set create make init empty copy of_string to_string sub sub_string extend
fill blit blit_string concat cat iter iteri map mapi trim escaped index rindex contains
uppercase_ascii lowercase_ascii capitalize_ascii uncapitalize_ascii compare equal`;

const hashtbl = `create clear reset copy add find find_opt find_all mem remove replace iter
filter_map_inplace fold length stats hash Make`;

const printf = `printf eprintf sprintf fprintf bprintf ifprintf kprintf ksprintf`;

const buffer = `create contents to_bytes sub blit nth length clear reset add_char add_string
add_bytes add_substring add_buffer`;

const map = `Make`;

const set = `Make`;

const jsString = `length get fromCharCode fromCharCodeMany fromCodePoint make charAt charCodeAt
codePointAt concat concatMany endsWith endsWithFrom includes includesFrom indexOf indexOfFrom
lastIndexOf lastIndexOfFrom localeCompare match_ normalize repeat replace replaceByRe
unsafeReplaceBy0 unsafeReplaceBy1 unsafeReplaceBy2 unsafeReplaceBy3 search slice sliceToEnd split
splitAtMost splitByRe splitByReAtMost startsWith startsWithFrom substr substrAtMost substring
substringToEnd toLowerCase toUpperCase trim castToArrayLike`;

const jsArray = `from fromMap isArray length copyWithin fillInPlace pop push pushMany reverseInPlace
shift sortInPlace sortInPlaceWith spliceInPlace removeFromInPlace removeCountInPlace unshift
unshiftMany concat concatMany includes indexOf indexOfFrom joinWith lastIndexOf slice copy
sliceFrom toString every everyi filter filteri find findi findIndex findIndexi forEach forEachi
map mapi reduce reducei reduceRight reduceRighti some somei unsafe_get unsafe_set`;

const jsMath = `_E _LN2 _LN10 _LOG2E _LOG10E _PI _SQRT1_2 _SQRT2 abs_int abs_float acos acosh asin
asinh atan atanh atan2 cbrt ceil_int ceil_float clz32 cos cosh exp expm1 floor_int floor_float
fround hypot hypotMany imul log log1p log10 log2 max_int maxMany_int max_float maxMany_float
min_int minMany_int min_float minMany_float pow_float random random_int round sign_int sign_float
sin sinh sqrt tan tanh trunc unsafe_ceil_int unsafe_floor_int unsafe_round unsafe_trunc`;

const jsDict = `get unsafeGet set keys empty unsafeDeleteKey entries values fromList fromArray map`;

const jsOption = `some isSome isSomeValue isNone getExn equal andThen map getWithDefault default
filter firstSome`;

const jsInt = `toExponential toExponentialWithPrecision toPrecision toPrecisionWithPrecision
toString toStringWithRadix toFloat equal max min`;

const jsFloat = `_NaN isNaN isFinite toExponential toExponentialWithPrecision toFixed
toFixedWithPrecision toPrecision toPrecisionWithPrecision toString toStringWithRadix fromString`;

const jsRe = `fromString fromStringWithFlags flags global ignoreCase lastIndex setLastIndex
multiline source sticky unicode exec_ test_ captures index input`;

const js = `log log2 log3 log4 logMany typeof undefined null String Array Math Dict Option Int
Float Re Json Promise Nullable Null Undefined Global Date List Exn Console Obj Types String2
Array2`;

const beltList = `length size head headExn tail tailExn add get getExn make makeBy shuffle drop
take splitAt concat concatMany reverseConcat flatten map zip zipBy mapWithIndex fromArray
toArray reverse mapReverse forEach forEachWithIndex reduce reduceWithIndex reduceReverse
mapReverse2 forEach2 reduce2 reduceReverse2 every some every2 some2 cmpByLength cmp eq has
getBy keep keepWithIndex keepMap partition unzip getAssoc hasAssoc removeAssoc setAssoc sort`;

const beltArray = `length size get getExn getUnsafe getUndefined set setExn setUnsafe shuffleInPlace
shuffle reverseInPlace reverse make makeUninitialized makeUninitializedUnsafe makeBy
makeByAndShuffle zip zipBy unzip concat concatMany slice sliceToEnd copy fill blit blitUnsafe
forEach map flatMap getBy getIndexBy keep keepWithIndex keepMap forEachWithIndex mapWithIndex
partition reduce reduceReverse reduceReverse2 reduceWithIndex joinWith some every every2 some2
cmp eq range rangeBy truncateToLengthUnsafe`;

const beltOption = `keep forEach getExn getUnsafe mapWithDefault map flatMap getWithDefault orElse
isSome isNone eq cmp`;

const beltResult = `getExn mapWithDefault map flatMap getWithDefault isOk isError eq cmp`;

const beltInt = `toFloat fromFloat fromString toString`;

const beltFloat = `toInt fromInt fromString toString`;

const beltMap = `make isEmpty has cmp eq findFirstBy forEach reduce every some size toList toArray
fromArray keysToArray valuesToArray minKey maxKey get getWithDefault getExn remove removeMany set
update merge mergeMany keep partition split map mapWithKey Int String Dict`;

const beltSet = `make fromArray isEmpty has add mergeMany remove removeMany union intersect diff
subset cmp eq forEach reduce every some keep partition size toArray toList minimum maximum get
getExn split Int String Dict`;

const belt = `Id Array SortArray MutableQueue MutableStack List Range Set Map MutableSet MutableMap
HashSet HashMap Option Result Int Float`;

function words(text: string) {
  return text.split(/\s+/).filter((w) => w);
}

/// The members of each module, keyed by its path. `Option`, `Result`, `Int`
/// and `Float` are Belt's modules, which solutions use after `open Belt`.
export const moduleMembers: { [path: string]: readonly string[] } = {
  List: words(list),
  Array: words(array),
  String: words(string),
  Char: words(char),
  Bytes: words(bytes),
  Hashtbl: words(hashtbl),
  Printf: words(printf),
  Buffer: words(buffer),
  Map: words(map),
  Set: words(set),
  Js: words(js),
  "Js.String": words(jsString),
  "Js.String2": words(jsString),
  "Js.Array": words(jsArray),
  "Js.Array2": words(jsArray),
  "Js.Math": words(jsMath),
  "Js.Dict": words(jsDict),
  "Js.Option": words(jsOption),
  "Js.Int": words(jsInt),
  "Js.Float": words(jsFloat),
  "Js.Re": words(jsRe),
  Belt: words(belt),
  "Belt.List": words(beltList),
  "Belt.Array": words(beltArray),
  "Belt.Option": words(beltOption),
  "Belt.Result": words(beltResult),
  "Belt.Int": words(beltInt),
  "Belt.Float": words(beltFloat),
  "Belt.Map": words(beltMap),
  "Belt.Set": words(beltSet),
  Option: words(beltOption),
  Result: words(beltResult),
  Int: words(beltInt),
  Float: words(beltFloat),
};

/// The modules a solution can name without opening anything.
export const topModules = [
  "List", "Array", "String", "Char", "Bytes", "Hashtbl", "Printf", "Buffer", "Map", "Set",
  "Js", "Belt", "Int32", "Int64", "Lazy", "Queue", "Stack", "Random", "Sys", "Format",
];
