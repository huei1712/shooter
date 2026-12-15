package com.mysticarsenal;

import net.minecraft.ChatFormatting;
import net.minecraft.util.StringRepresentable;

/** Ba he nguyen to cua den co va boss. */
public enum Element implements StringRepresentable {
    FIRE("fire", ChatFormatting.GOLD),
    FROST("frost", ChatFormatting.AQUA),
    NATURE("nature", ChatFormatting.GREEN);

    private final String name;
    private final ChatFormatting color;

    Element(String name, ChatFormatting color) {
        this.name = name;
        this.color = color;
    }

    public ChatFormatting color() {
        return color;
    }

    @Override
    public String getSerializedName() {
        return name;
    }

    public static Element byName(String name) {
        for (Element e : values()) if (e.name.equals(name)) return e;
        return FIRE;
    }
}
