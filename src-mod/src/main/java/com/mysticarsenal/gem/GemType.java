package com.mysticarsenal.gem;

import net.minecraft.ChatFormatting;

/** Cac loai ngoc khảm. */
public enum GemType {
    BLOOD("blood_gem", ChatFormatting.DARK_RED),     // hut 10% sat thuong thanh mau
    EMBER("ember_gem", ChatFormatting.GOLD),         // dot chay 4 giay
    FROST("frost_gem", ChatFormatting.AQUA),         // lam cham + dong bang
    STORM("storm_gem", ChatFormatting.YELLOW),       // 20%: set danh them 8 sat thuong
    VENOM("venom_gem", ChatFormatting.DARK_GREEN),   // trung doc
    FURY("fury_gem", ChatFormatting.LIGHT_PURPLE);   // 15%: chi mang x1.8

    public final String id;
    public final ChatFormatting color;

    GemType(String id, ChatFormatting color) {
        this.id = id;
        this.color = color;
    }

    public static GemType byId(String id) {
        for (GemType g : values()) if (g.id.equals(id)) return g;
        return null;
    }
}
