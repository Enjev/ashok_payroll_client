export const toProperCase = (value: any): any => {
  if (typeof value !== 'string') return value;
  
  // Format each word to have a capital first letter and lowercase for the rest.
  return value.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase()
  );
};
