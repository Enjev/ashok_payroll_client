import pandas as pd

try:
    df = pd.read_excel(r'C:\Users\ELCOT\Documents\payload\SLAVES.xlsx')
    
    emp_nos = [9941, 10435, 10529, 10536, 10559, 10601, 10621, 10634, 10669, 10115, 10159, 10212, 10264, 10331, 10388, 10568, 11427, 11604, 11650, 11564, 11590, 11608, 11654, 11746, 11789, 11794, 11841, 11847, 11848, 11849, 11851, 11853, 11855, 11864, 11891, 11859, 11862, 11902, 11961, 11968, 11974, 11978, 11983, 11984, 11987, 11991, 11998, 11999, 12014, 12064, 12084, 12090, 12114, 12130, 12138, 12139, 12143, 12144, 12148, 12155, 12157, 12250, 12263, 12275, 12284, 12296, 12298, 12320, 12364, 12414, 12640, 12641, 12644, 12645, 12646, 12647, 12648, 12651, 12652, 12653, 12654, 12655, 12681, 12691, 12788, 12800, 12804, 12869, 12870, 12895, 12952, 12960, 12968, 12996, 13090, 13091, 13092, 13093, 13094, 13099, 13118, 13122, 13123, 13125, 13126, 13127, 13128, 13130, 13131, 13132, 13133, 13134, 13135, 13137, 13138, 13140, 12234]
    
    # Identify the column containing employee number
    emp_col = None
    for col in df.columns:
        if 'emp' in col.lower() or 'no' in col.lower() or 'code' in col.lower() or 'id' in col.lower():
            emp_col = col
            break
            
    name_col = None
    for col in df.columns:
        if 'name' in col.lower():
            name_col = col
            break
            
    if emp_col and name_col:
        # filter
        filtered_df = df[df[emp_col].isin(emp_nos)]
        
        # print results
        print(f"emp_no | first_name | full_name")
        print("-" * 40)
        for index, row in filtered_df.iterrows():
            # sometimes name is a single column, sometimes split. Let's just print what we find
            # try to see if there is a first name col
            first_name = row.get('First Name', row.get('first_name', ''))
            print(f"{row[emp_col]} | {first_name} | {row[name_col]}")
            
        print(f"\nFound {len(filtered_df)} matches out of {len(emp_nos)} requested.")
    else:
        print("Could not automatically determine employee number or name columns.")
        print("Columns available:", df.columns.tolist())
        
except Exception as e:
    print("Error:", e)
