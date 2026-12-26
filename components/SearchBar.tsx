import Feather from "@expo/vector-icons/Feather";
import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Pressable, TextInput, View } from "react-native";

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}

const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = "Search by service or username",
}) => {
  return (
    <View className="h-[50px] w-full flex-row items-center rounded-full border border-neutral-200 bg-white px-4">
      <Feather name="search" size={18} color="#737373" />

      <TextInput
        className="ml-3 h-full flex-1 text-[15px] text-neutral-800"
        style={{ textAlignVertical: "center", includeFontPadding: false }}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#737373"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="never"
      />

      {value.length > 0 && (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          className="ml-2 active:opacity-60 rounded-full"
        >
          <Ionicons name="close-circle" size={19} color="#A3A3A3" />
        </Pressable>
      )}
    </View>
  );
};

export default SearchBar;
